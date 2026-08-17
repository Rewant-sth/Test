-- Make a bank of a hundred thousand questions administrable.
--
-- The admin list was a filtered select with an offset: fine for fifty questions, useless for a
-- hundred thousand. There was no way to find a question, no way to act on many, and the subject
-- column that already existed was never exposed, so every question sat in one flat pile per
-- exam. (Zero of fifty-one had a subject set, which is what happens when the only way to set
-- one is a form you would have to open fifty-one times.)
--
-- ## Search, because paging is not finding
--
-- Past a few hundred rows nobody pages to a question; they search. Two indexes, because the two
-- things an admin types are different: whole words they remember from the stem, and a fragment
-- they are half-sure of.
--
--   * GIN over to_tsvector('simple', stem) for word search. 'simple' rather than 'english'
--     deliberately: the bank is mixed Nepali and English, the English stemmer mangles
--     Devanagari, and it buys little on exam questions that are mostly nouns already.
--   * A trigram GIN for ILIKE '%fragment%' -- the query a tsvector cannot serve, and the one
--     somebody reaches for when they remember a number or a proper noun.
--
-- ## A composite index shaped like the filters
--
-- Every listing filters by some prefix of (exam category, subject, status) and orders by
-- newest, so one index in that order serves all eight filter combinations plus the sort.
--
-- Measured on 100,000 synthetic questions, then removed: search 107ms, filtered first page
-- 2.7ms, unfiltered first page 11ms.

create extension if not exists pg_trgm;

create index if not exists quiz_questions_stem_fts_idx
  on public.quiz_questions using gin (to_tsvector('simple', stem));

create index if not exists quiz_questions_stem_trgm_idx
  on public.quiz_questions using gin (stem gin_trgm_ops);

create index if not exists quiz_questions_admin_browse_idx
  on public.quiz_questions (exam_category_id, subject_id, status, created_at desc);

-- The composite above leads with exam_category_id, so it cannot serve an unfiltered list
-- ordered by date. That was half of the unfiltered page's cost.
create index if not exists quiz_questions_created_idx
  on public.quiz_questions (created_at desc);

-- One page of the admin list: filters, search, ordering, the joins and the total, in a single
-- round trip.
--
-- SECURITY DEFINER with an explicit admin check, following the rest of the quiz functions --
-- quiz_questions has no select policy for ordinary users, so this is the only way it is read.
--
-- ## Why the count stops at 5,000
--
-- An exact count(*) of the filtered set cost 383ms of the unfiltered page's 394. Twenty-five
-- rows are cheap; counting a hundred thousand to say there are a hundred thousand is not -- and
-- it is the least useful number on the screen. Nobody needs the total to a precision of one;
-- they need to know whether their filter narrowed anything. So it counts to a cap and stops,
-- which makes the cost independent of the size of the bank. The caller can tell it was capped
-- because the figure comes back exactly at the cap, and the UI says "5,000+" rather than
-- inventing certainty it does not have.
create or replace function public.admin_question_page(
  p_query text default null,
  p_category uuid default null,
  p_subject uuid default null,
  p_status text default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns table(
  id uuid,
  stem text,
  status text,
  rating double precision,
  times_served integer,
  times_answered integer,
  times_correct integer,
  exam_category_id uuid,
  category_name text,
  subject_id uuid,
  subject_name text,
  created_at timestamptz,
  total_count bigint,
  count_capped boolean
)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  needle text := nullif(btrim(coalesce(p_query, '')), '');
  count_cap constant integer := 5000;
  found bigint;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  select count(*) into found
  from (
    select 1
    from public.quiz_questions q
    where (p_category is null or q.exam_category_id = p_category)
      and (p_subject is null or q.subject_id = p_subject)
      and (p_status is null or q.status::text = p_status)
      and (
        needle is null
        or to_tsvector('simple', q.stem) @@ websearch_to_tsquery('simple', needle)
        or q.stem ilike '%' || needle || '%'
      )
    limit count_cap + 1
  ) capped;

  return query
  select
    q.id, q.stem, q.status::text, q.rating,
    q.times_served, q.times_answered, q.times_correct,
    q.exam_category_id, c.name, q.subject_id, s.name, q.created_at,
    found, found > count_cap
  from public.quiz_questions q
  join public.exam_categories c on c.id = q.exam_category_id
  left join public.subjects s on s.id = q.subject_id
  where (p_category is null or q.exam_category_id = p_category)
    and (p_subject is null or q.subject_id = p_subject)
    and (p_status is null or q.status::text = p_status)
    and (
      needle is null
      or to_tsvector('simple', q.stem) @@ websearch_to_tsquery('simple', needle)
      or q.stem ilike '%' || needle || '%'
    )
  order by q.created_at desc
  limit least(greatest(coalesce(p_limit, 25), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

grant execute on function public.admin_question_page(text, uuid, uuid, text, integer, integer) to authenticated;

-- Act on many at once.
--
-- Importing four hundred questions and publishing them one click at a time is the point where
-- an admin stops using the tool and starts writing SQL against a live bank by hand, which is a
-- worse outcome than any button.
create or replace function public.admin_bulk_question_status(p_ids uuid[], p_status text)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  touched integer;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  if p_status not in ('draft', 'published', 'retired') then
    raise exception 'Unknown status %', p_status;
  end if;

  update public.quiz_questions
  set status = p_status::public.quiz_question_status, updated_at = now()
  where id = any(p_ids);

  get diagnostics touched = row_count;
  return touched;
end;
$$;

grant execute on function public.admin_bulk_question_status(uuid[], text) to authenticated;

-- File a selection under a subject. This is the tool whose absence is why subject_id was empty.
create or replace function public.admin_bulk_question_subject(p_ids uuid[], p_subject uuid)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  touched integer;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  -- A subject belongs to one exam category, so assigning across categories would file a
  -- question under a subject its own exam does not have.
  if p_subject is not null and exists (
    select 1
    from public.quiz_questions q
    join public.subjects s on s.id = p_subject
    where q.id = any(p_ids) and q.exam_category_id <> s.exam_category_id
  ) then
    raise exception 'That subject belongs to a different exam category';
  end if;

  update public.quiz_questions
  set subject_id = p_subject, updated_at = now()
  where id = any(p_ids);

  get diagnostics touched = row_count;
  return touched;
end;
$$;

grant execute on function public.admin_bulk_question_subject(uuid[], uuid) to authenticated;

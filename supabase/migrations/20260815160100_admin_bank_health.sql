-- Where the bank needs attention, per exam category.
--
-- At fifty questions an admin reads the list and knows the bank. At a hundred thousand nobody
-- does, so quality stops being something you notice and becomes something you compute.
--
-- Three of these are workload. Two are quality signals worth explaining.
--
-- `unseen` is published questions nobody has answered. Their rating is still the number they
-- were seeded with rather than anything a player said, so a bank that is mostly unseen is a
-- bank whose difficulty is a guess.
--
-- `suspect` is the useful one: answered enough times to mean something, and almost everybody
-- got it right or almost nobody did. A question everyone answers correctly teaches nothing and
-- cannot move a rating; a question nobody gets is usually mis-keyed rather than hard, and
-- looking for the ones everybody "fails" is the fastest way to find a wrong correct_index in a
-- bank too large to read.
create or replace function public.admin_bank_health()
returns table(
  exam_category_id uuid,
  category_name text,
  total integer,
  draft integer,
  published integer,
  retired integer,
  unsubjected integer,
  unseen integer,
  suspect integer,
  median_rating double precision
)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;

  return query
  select
    c.id,
    c.name,
    count(q.id)::integer,
    count(q.id) filter (where q.status = 'draft')::integer,
    count(q.id) filter (where q.status = 'published')::integer,
    count(q.id) filter (where q.status = 'retired')::integer,
    count(q.id) filter (where q.subject_id is null)::integer,
    count(q.id) filter (where q.status = 'published' and q.times_answered = 0)::integer,
    count(q.id) filter (
      where q.times_answered >= 20
        and (
          q.times_correct::double precision / nullif(q.times_answered, 0) >= 0.97
          or q.times_correct::double precision / nullif(q.times_answered, 0) <= 0.05
        )
    )::integer,
    percentile_cont(0.5) within group (order by q.rating)::double precision
  from public.exam_categories c
  left join public.quiz_questions q on q.exam_category_id = c.id
  group by c.id, c.name
  order by c.name;
end;
$$;

grant execute on function public.admin_bank_health() to authenticated;

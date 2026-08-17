-- Public buckets serve objects via signed public URLs without needing a
-- broad SELECT policy; this policy only enabled listing, which we don't use.
drop policy "Material files are publicly readable" on storage.objects;

create index comment_flags_reporter_idx on public.comment_flags (reporter_id);
create index comment_flags_resolved_by_idx on public.comment_flags (resolved_by);
create index comment_upvotes_user_idx on public.comment_upvotes (user_id);

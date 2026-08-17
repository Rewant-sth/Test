revoke execute on function public.comments_before_insert() from anon, authenticated;
revoke execute on function public.comments_after_insert() from anon, authenticated;
revoke execute on function public.comments_after_soft_delete() from anon, authenticated;
revoke execute on function public.comments_guard_update() from anon, authenticated;
revoke execute on function public.comment_upvotes_after_change() from anon, authenticated;

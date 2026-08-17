-- An image is content on its own: posting a screenshot with no caption is the normal way
-- to answer "what does your error look like?". The old check demanded at least one
-- character of body, so an image-only comment was rejected outright.
alter table public.comments drop constraint if exists comments_body_check;

alter table public.comments add constraint comments_body_check
  check (
    char_length(body) <= 5000
    and (char_length(btrim(body)) >= 1 or image_url is not null)
  );

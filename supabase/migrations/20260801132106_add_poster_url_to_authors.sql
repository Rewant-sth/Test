-- The landing page slider stretched avatar_url into a wide banner, so a portrait
-- profile photo got cropped to a sliver. Posters are now their own image.
alter table public.authors add column if not exists poster_url text;

comment on column public.authors.poster_url is 'Wide banner artwork for the landing page slider. Distinct from avatar_url, which is the round profile photo.';

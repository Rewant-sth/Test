-- Events carry two images. The poster is portrait — it is what a poster actually is, and
-- it fills the event page and the card grid. The banner is horizontal, for the wide slots
-- a portrait crop cannot survive: the landing-page highlight and share previews.
alter table public.events add column banner_url text;

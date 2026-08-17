-- Organisers asked for the registrant's college on the attendance sheet. Optional: a
-- self-taught candidate is exactly the person these events are for, and a required field
-- would turn "none" into noise anyway.
alter table public.event_registrations
  add column college text check (college is null or char_length(college) <= 160);

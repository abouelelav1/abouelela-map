-- =====================================================================================
-- ABOUELELA MAP — 004: licensed media URLs
-- Heroes and items can carry artwork URLs once rights are cleared. Until then they stay
-- null and the app renders its own SVG artwork. Only https URLs are accepted.
-- =====================================================================================

alter table public.heroes
  add column image_url text check (image_url is null or image_url ~ '^https://');

alter table public.items
  add column icon_url text check (icon_url is null or icon_url ~ '^https://');

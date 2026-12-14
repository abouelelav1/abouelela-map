-- =====================================================================================
-- ABOUELELA MAP — 004: licensed media URLs
-- heroes.image_url and items.image_url (001) stay null until artwork rights are cleared;
-- the app then renders its own SVG artwork. From now on only https URLs are accepted.
-- In the offline dataset these map to `Hero.imageUrl` and `Item.iconUrl`.
-- =====================================================================================

alter table public.heroes
  add constraint heroes_image_url_https check (image_url is null or image_url ~ '^https://');

alter table public.items
  add constraint items_image_url_https check (image_url is null or image_url ~ '^https://');

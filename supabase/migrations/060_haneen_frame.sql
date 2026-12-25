-- =====================================================================================
-- 060: The "Haneen" moving frame (owner request 2026-12-25)
--
--   It carries a name, so it is a personal gift: no price, given from the admin dashboard, and `giftOnly` keeps
--   it out of the shop for everybody who does not have it.
-- =====================================================================================
insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, preview_config_json, sort_order) values
  ('border-haneen', 'avatar_border', 'إطار حنين', 'Haneen', 'sssr', '{"stops":["#A855F7","#FBBF24"],"glow":"#A855F7","art":"border_haneen","shape":"round","animated":true,"giftOnly":true}', 305)
on conflict (slug) do nothing;

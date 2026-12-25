-- =====================================================================================
-- 052: Wave 1 — five character skins, five frames, five nameplates and five name badges
--
-- Prices are the owner's (wave1_manifest.json), in earned Coins. Buying goes through
-- purchase_cosmetic_with_coins like every other item. Needs 049 for the new types and rarities.
-- =====================================================================================
insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins, preview_config_json, sort_order)
select v.slug, v.type::public.cosmetic_type, v.name_ar, v.name_en, v.rarity::public.cosmetic_rarity, v.price_coins, v.config::jsonb, v.sort_order
from (values
  ('skin-pharaoh', 'skin', 'محارب الفرعون', 'Pharaoh Anubis', 'mythic', 2500, '{"stops":["#FDE68A","#F59E0B"],"glow":"#F59E0B","art":"skin-pharaoh","particles":"embers","animated":true}', 200),
  ('skin-neon', 'skin', 'مغتالة النيون', 'Neon Valkyrie', 'epic', 1800, '{"stops":["#F0ABFC","#C026D3"],"glow":"#C026D3","art":"skin-neon","particles":"sparks","animated":true}', 210),
  ('skin-samurai', 'skin', 'ساموراي السايبر', 'Cyber Samurai', 'legendary', 2200, '{"stops":["#EF4444","#06B6D4"],"glow":"#06B6D4","art":"skin-samurai","particles":"sparks","animated":true}', 220),
  ('skin-frost', 'skin', 'إمبراطورة الصقيع', 'Frost Empress', 'mythic', 3200, '{"stops":["#E0F2FE","#60A5FA"],"glow":"#60A5FA","art":"skin-frost","particles":"stars","animated":true}', 230),
  ('skin-inferno', 'skin', 'شيطان اللهب', 'Inferno Demon', 'sssr', 5000, '{"stops":["#F59E0B","#EF4444"],"glow":"#EF4444","art":"skin-inferno","particles":"embers","animated":true}', 240),
  ('wave1-border-pharaoh', 'avatar_border', 'فرعوني أسطوري', 'Pharaoh Scarab', 'mythic', 800, '{"glow":"#F59E0B","art":"border-pharaoh","animated":true,"shape":"square"}', 200),
  ('wave1-border-cyber', 'avatar_border', 'نيون سايبر', 'Cyber Glitch', 'epic', 650, '{"glow":"#06B6D4","art":"border-cyber","animated":true,"shape":"square"}', 210),
  ('wave1-border-frost', 'avatar_border', 'بلورات الجليد', 'Frosted Ice', 'legendary', 750, '{"glow":"#60A5FA","art":"border-frost","animated":true,"shape":"square"}', 220),
  ('wave1-border-dragon', 'avatar_border', 'لهيب التنين', 'Dragon Flame', 'mythic', 950, '{"glow":"#EF4444","art":"border-dragon","animated":true,"shape":"square"}', 230),
  ('wave1-border-sssr', 'avatar_border', 'التاج الملكي SSSR', 'Supreme SSSR', 'sssr', 1500, '{"glow":"#FFD700","art":"border-sssr","animated":true,"shape":"square"}', 240),
  ('wave1-plate-fire', 'nameplate', 'لهيب النار', 'Blazing Fire', 'legendary', 500, '{"glow":"#EF4444","art":"plate-fire","animated":true}', 200),
  ('wave1-plate-cyber', 'nameplate', 'سايبر نيون', 'Cyber Glitch Plate', 'epic', 450, '{"glow":"#06B6D4","art":"plate-cyber","animated":true}', 210),
  ('wave1-plate-frost', 'nameplate', 'الجليد السماوي', 'Celestial Ice', 'mythic', 600, '{"glow":"#60A5FA","art":"plate-frost","animated":true}', 220),
  ('wave1-plate-lightning', 'nameplate', 'البرق الكهربائي', 'Electric Lightning', 'legendary', 550, '{"glow":"#3B82F6","art":"plate-lightning","animated":true}', 230),
  ('wave1-plate-sssr', 'nameplate', 'التاج والمجرة SSSR', 'Royal Galaxy SSSR', 'sssr', 1200, '{"glow":"#FFD700","art":"plate-sssr","animated":true}', 240),
  ('wave1-badge-ankh', 'badge', 'عنخ الفرعون', 'Pharaoh Ankh', 'mythic', 300, '{"glow":"#F59E0B","art":"badge-ankh","animated":true}', 200),
  ('wave1-badge-katana', 'badge', 'كاتانا النيون', 'Neon Katana', 'epic', 250, '{"glow":"#C026D3","art":"badge-katana","animated":true}', 210),
  ('wave1-badge-ice', 'badge', 'نجمة الجليد', 'Ice Star', 'legendary', 280, '{"glow":"#60A5FA","art":"badge-ice","animated":true}', 220),
  ('wave1-badge-dragon', 'badge', 'جمجمة التنين', 'Dragon Skull', 'mythic', 350, '{"glow":"#EF4444","art":"badge-dragon","animated":true}', 230),
  ('wave1-badge-crown', 'badge', 'التاج المجنح SSSR', 'Golden Crown SSSR', 'sssr', 600, '{"glow":"#FFD700","art":"badge-crown","animated":true}', 240)
) as v (slug, type, name_ar, name_en, rarity, price_coins, config, sort_order)
on conflict (slug) do nothing;

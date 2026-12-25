-- =====================================================================================
-- 054: Wave 2 — five more character skins, frames, nameplates and name badges
--
-- Prices are the owner's (wave2_manifest.json), in earned Coins. Skins also say whose they are
-- (boys or girls), for the shop's filter. Needs 049 for the types and rarities.
-- =====================================================================================
insert into public.cosmetic_items (slug, type, name_ar, name_en, rarity, price_coins, preview_config_json, sort_order)
select v.slug, v.type::public.cosmetic_type, v.name_ar, v.name_en, v.rarity::public.cosmetic_rarity, v.price_coins, v.config::jsonb, v.sort_order
from (values
  ('skin-valkyrie', 'skin', 'فالكيري النور', 'Celestial Valkyrie', 'legendary', 2400, '{"stops":["#FEF08A","#F59E0B"],"glow":"#F59E0B","art":"skin-valkyrie","particles":"stars","animated":true,"gender":"female"}', 250),
  ('skin-pirate', 'skin', 'قبطان الأعماق', 'Abyssal Pirate', 'epic', 1900, '{"stops":["#6EE7B7","#10B981"],"glow":"#10B981","art":"skin-pirate","particles":"embers","animated":true,"gender":"male"}', 260),
  ('skin-sakura', 'skin', 'كونوإيتشي الساكورا', 'Sakura Kunoichi', 'mythic', 2900, '{"stops":["#FBCFE8","#F43F5E"],"glow":"#F43F5E","art":"skin-sakura","particles":"snow","animated":true,"gender":"female"}', 270),
  ('skin-mecha', 'skin', 'فارس الميكا', 'Storm Mecha', 'mythic', 3400, '{"stops":["#BAE6FD","#38BDF8"],"glow":"#38BDF8","art":"skin-mecha","particles":"sparks","animated":true,"gender":"male"}', 280),
  ('skin-void', 'skin', 'إمبراطورة الفراغ', 'Void Empress', 'sssr', 5000, '{"stops":["#FFD700","#A855F7"],"glow":"#A855F7","art":"skin-void","particles":"stars","animated":true,"gender":"female"}', 290),
  ('wave2-border-valkyrie', 'avatar_border', 'أجنحة الفالكيري الذهبية', 'Angelic Valkyrie', 'legendary', 750, '{"glow":"#F59E0B","art":"border-valkyrie","animated":true,"shape":"square"}', 250),
  ('wave2-border-pirate', 'avatar_border', 'قرصان الزمرد الملعون', 'Cursed Emerald', 'epic', 650, '{"glow":"#10B981","art":"border-pirate","animated":true,"shape":"square"}', 260),
  ('wave2-border-sakura', 'avatar_border', 'ساكورا والكاتانا', 'Sakura Katana', 'mythic', 850, '{"glow":"#F43F5E","art":"border-sakura","animated":true,"shape":"square"}', 270),
  ('wave2-border-mecha', 'avatar_border', 'ميكا الدوائر الكهربائية', 'Mecha Circuit', 'mythic', 950, '{"glow":"#38BDF8","art":"border-mecha","animated":true,"shape":"square"}', 280),
  ('wave2-border-void', 'avatar_border', 'الثقب الأسود SSSR', 'Void SSSR', 'sssr', 1500, '{"glow":"#A855F7","art":"border-void","animated":true,"shape":"square"}', 290),
  ('wave2-plate-valkyrie', 'nameplate', 'أجنحة الضوء الذهبي', 'Golden Wings', 'legendary', 500, '{"glow":"#F59E0B","art":"plate-valkyrie","animated":true}', 250),
  ('wave2-plate-pirate', 'nameplate', 'ضباب البحر الزمردي', 'Emerald Sea-Mist', 'epic', 450, '{"glow":"#10B981","art":"plate-pirate","animated":true}', 260),
  ('wave2-plate-sakura', 'nameplate', 'بتلات الساكورا', 'Sakura Petals', 'mythic', 600, '{"glow":"#F43F5E","art":"plate-sakura","animated":true}', 270),
  ('wave2-plate-mecha', 'nameplate', 'بار الميكا الكهربائي', 'Mecha Thunder', 'mythic', 650, '{"glow":"#38BDF8","art":"plate-mecha","animated":true}', 280),
  ('wave2-plate-void', 'nameplate', 'شريط الثقب الأسود SSSR', 'Void Plate SSSR', 'sssr', 1200, '{"glow":"#A855F7","art":"plate-void","animated":true}', 290),
  ('wave2-badge-shield', 'badge', 'درع الفالكيري', 'Valkyrie Shield', 'legendary', 280, '{"glow":"#F59E0B","art":"badge-shield","animated":true}', 250),
  ('wave2-badge-skull', 'badge', 'جمجمة القرصان الملعون', 'Cursed Skull', 'epic', 250, '{"glow":"#10B981","art":"badge-skull","animated":true}', 260),
  ('wave2-badge-fox', 'badge', 'قناع الثعلب ساكورا', 'Sakura Fox Mask', 'mythic', 320, '{"glow":"#F43F5E","art":"badge-fox","animated":true}', 270),
  ('wave2-badge-core', 'badge', 'قلب الميكا الكهربائي', 'Mecha Core', 'mythic', 350, '{"glow":"#38BDF8","art":"badge-core","animated":true}', 280),
  ('wave2-badge-voidcrown', 'badge', 'تاج الفراغ الملكي SSSR', 'Void Crown SSSR', 'sssr', 600, '{"glow":"#A855F7","art":"badge-voidcrown","animated":true}', 290)
) as v (slug, type, name_ar, name_en, rarity, price_coins, config, sort_order)
on conflict (slug) do nothing;

update public.cosmetic_items i
set preview_config_json = i.preview_config_json || jsonb_build_object('gender', v.gender)
from (values ('skin-pharaoh', 'male'), ('skin-neon', 'female'), ('skin-samurai', 'male'), ('skin-frost', 'female'), ('skin-inferno', 'male')) as v (slug, gender)
where i.slug = v.slug and not i.preview_config_json ? 'gender';

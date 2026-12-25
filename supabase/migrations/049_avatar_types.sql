-- =====================================================================================
-- 049: New cosmetic types and rarities for the shadow warrior (owner request 2026-12-25, phase 1)
--
-- Alone in its file: Postgres does not let a new enum value be used in the transaction that adds it.
-- =====================================================================================
alter type public.cosmetic_type add value if not exists 'helmet';
alter type public.cosmetic_type add value if not exists 'armor';
alter type public.cosmetic_type add value if not exists 'weapon';
alter type public.cosmetic_type add value if not exists 'wings';
alter type public.cosmetic_type add value if not exists 'aura';
alter type public.cosmetic_type add value if not exists 'name_style';
alter type public.cosmetic_type add value if not exists 'skin';
alter type public.cosmetic_type add value if not exists 'nameplate';
alter type public.cosmetic_rarity add value if not exists 'common' before 'rare';
alter type public.cosmetic_rarity add value if not exists 'sssr' after 'mythic';

-- =====================================================================================
-- MOBA PRO — Migration 015: public-banners Storage bucket + self-hosted hero banners
--
-- Replaces external Moonton CDN hotlinks with self-hosted Supabase Storage paths:
--   storage://public-banners/heroes/<slug>.jpg
-- Upload all 133 banners with: node scripts/upload-hero-banners.mjs
-- =====================================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'public-banners',
  'public-banners',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public banners: anyone can read" on storage.objects;
create policy "public banners: anyone can read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'public-banners');

drop policy if exists "public banners: admin write" on storage.objects;
create policy "public banners: admin write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'public-banners' and public.is_admin());

drop policy if exists "public banners: admin update" on storage.objects;
create policy "public banners: admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'public-banners' and public.is_admin())
  with check (bucket_id = 'public-banners' and public.is_admin());

drop policy if exists "public banners: admin delete" on storage.objects;
create policy "public banners: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'public-banners' and public.is_admin());

insert into public.remote_media_assets (asset_key, category, cdn_url, version)
values
  ('hero_banner:tigreal', 'hero_banner', 'storage://public-banners/heroes/tigreal.jpg', 2),
  ('hero_banner:franco', 'hero_banner', 'storage://public-banners/heroes/franco.jpg', 2),
  ('hero_banner:chou', 'hero_banner', 'storage://public-banners/heroes/chou.jpg', 2),
  ('hero_banner:balmond', 'hero_banner', 'storage://public-banners/heroes/balmond.jpg', 2),
  ('hero_banner:saber', 'hero_banner', 'storage://public-banners/heroes/saber.jpg', 2),
  ('hero_banner:ling', 'hero_banner', 'storage://public-banners/heroes/ling.jpg', 2),
  ('hero_banner:eudora', 'hero_banner', 'storage://public-banners/heroes/eudora.jpg', 2),
  ('hero_banner:kagura', 'hero_banner', 'storage://public-banners/heroes/kagura.jpg', 2),
  ('hero_banner:layla', 'hero_banner', 'storage://public-banners/heroes/layla.jpg', 2),
  ('hero_banner:miya', 'hero_banner', 'storage://public-banners/heroes/miya.jpg', 2),
  ('hero_banner:rafaela', 'hero_banner', 'storage://public-banners/heroes/rafaela.jpg', 2),
  ('hero_banner:estes', 'hero_banner', 'storage://public-banners/heroes/estes.jpg', 2),
  ('hero_banner:aamon', 'hero_banner', 'storage://public-banners/heroes/aamon.jpg', 2),
  ('hero_banner:akai', 'hero_banner', 'storage://public-banners/heroes/akai.jpg', 2),
  ('hero_banner:aldous', 'hero_banner', 'storage://public-banners/heroes/aldous.jpg', 2),
  ('hero_banner:alice', 'hero_banner', 'storage://public-banners/heroes/alice.jpg', 2),
  ('hero_banner:alpha', 'hero_banner', 'storage://public-banners/heroes/alpha.jpg', 2),
  ('hero_banner:alucard', 'hero_banner', 'storage://public-banners/heroes/alucard.jpg', 2),
  ('hero_banner:angela', 'hero_banner', 'storage://public-banners/heroes/angela.jpg', 2),
  ('hero_banner:argus', 'hero_banner', 'storage://public-banners/heroes/argus.jpg', 2),
  ('hero_banner:arlott', 'hero_banner', 'storage://public-banners/heroes/arlott.jpg', 2),
  ('hero_banner:atlas', 'hero_banner', 'storage://public-banners/heroes/atlas.jpg', 2),
  ('hero_banner:aulus', 'hero_banner', 'storage://public-banners/heroes/aulus.jpg', 2),
  ('hero_banner:aurora', 'hero_banner', 'storage://public-banners/heroes/aurora.jpg', 2),
  ('hero_banner:badang', 'hero_banner', 'storage://public-banners/heroes/badang.jpg', 2),
  ('hero_banner:bane', 'hero_banner', 'storage://public-banners/heroes/bane.jpg', 2),
  ('hero_banner:barats', 'hero_banner', 'storage://public-banners/heroes/barats.jpg', 2),
  ('hero_banner:baxia', 'hero_banner', 'storage://public-banners/heroes/baxia.jpg', 2),
  ('hero_banner:beatrix', 'hero_banner', 'storage://public-banners/heroes/beatrix.jpg', 2),
  ('hero_banner:belerick', 'hero_banner', 'storage://public-banners/heroes/belerick.jpg', 2),
  ('hero_banner:benedetta', 'hero_banner', 'storage://public-banners/heroes/benedetta.jpg', 2),
  ('hero_banner:brody', 'hero_banner', 'storage://public-banners/heroes/brody.jpg', 2),
  ('hero_banner:bruno', 'hero_banner', 'storage://public-banners/heroes/bruno.jpg', 2),
  ('hero_banner:carmilla', 'hero_banner', 'storage://public-banners/heroes/carmilla.jpg', 2),
  ('hero_banner:cecilion', 'hero_banner', 'storage://public-banners/heroes/cecilion.jpg', 2),
  ('hero_banner:change', 'hero_banner', 'storage://public-banners/heroes/change.jpg', 2),
  ('hero_banner:chip', 'hero_banner', 'storage://public-banners/heroes/chip.jpg', 2),
  ('hero_banner:cici', 'hero_banner', 'storage://public-banners/heroes/cici.jpg', 2),
  ('hero_banner:claude', 'hero_banner', 'storage://public-banners/heroes/claude.jpg', 2),
  ('hero_banner:clint', 'hero_banner', 'storage://public-banners/heroes/clint.jpg', 2),
  ('hero_banner:cyclops', 'hero_banner', 'storage://public-banners/heroes/cyclops.jpg', 2),
  ('hero_banner:diggie', 'hero_banner', 'storage://public-banners/heroes/diggie.jpg', 2),
  ('hero_banner:dyrroth', 'hero_banner', 'storage://public-banners/heroes/dyrroth.jpg', 2),
  ('hero_banner:edith', 'hero_banner', 'storage://public-banners/heroes/edith.jpg', 2),
  ('hero_banner:esmeralda', 'hero_banner', 'storage://public-banners/heroes/esmeralda.jpg', 2),
  ('hero_banner:fanny', 'hero_banner', 'storage://public-banners/heroes/fanny.jpg', 2),
  ('hero_banner:faramis', 'hero_banner', 'storage://public-banners/heroes/faramis.jpg', 2),
  ('hero_banner:floryn', 'hero_banner', 'storage://public-banners/heroes/floryn.jpg', 2),
  ('hero_banner:fredrinn', 'hero_banner', 'storage://public-banners/heroes/fredrinn.jpg', 2),
  ('hero_banner:freya', 'hero_banner', 'storage://public-banners/heroes/freya.jpg', 2),
  ('hero_banner:gatotkaca', 'hero_banner', 'storage://public-banners/heroes/gatotkaca.jpg', 2),
  ('hero_banner:gloo', 'hero_banner', 'storage://public-banners/heroes/gloo.jpg', 2),
  ('hero_banner:gord', 'hero_banner', 'storage://public-banners/heroes/gord.jpg', 2),
  ('hero_banner:granger', 'hero_banner', 'storage://public-banners/heroes/granger.jpg', 2),
  ('hero_banner:grock', 'hero_banner', 'storage://public-banners/heroes/grock.jpg', 2),
  ('hero_banner:guinevere', 'hero_banner', 'storage://public-banners/heroes/guinevere.jpg', 2),
  ('hero_banner:gusion', 'hero_banner', 'storage://public-banners/heroes/gusion.jpg', 2),
  ('hero_banner:hanabi', 'hero_banner', 'storage://public-banners/heroes/hanabi.jpg', 2),
  ('hero_banner:hanzo', 'hero_banner', 'storage://public-banners/heroes/hanzo.jpg', 2),
  ('hero_banner:harith', 'hero_banner', 'storage://public-banners/heroes/harith.jpg', 2),
  ('hero_banner:harley', 'hero_banner', 'storage://public-banners/heroes/harley.jpg', 2),
  ('hero_banner:hayabusa', 'hero_banner', 'storage://public-banners/heroes/hayabusa.jpg', 2),
  ('hero_banner:helcurt', 'hero_banner', 'storage://public-banners/heroes/helcurt.jpg', 2),
  ('hero_banner:hilda', 'hero_banner', 'storage://public-banners/heroes/hilda.jpg', 2),
  ('hero_banner:hirara', 'hero_banner', 'storage://public-banners/heroes/hirara.jpg', 2),
  ('hero_banner:hylos', 'hero_banner', 'storage://public-banners/heroes/hylos.jpg', 2),
  ('hero_banner:irithel', 'hero_banner', 'storage://public-banners/heroes/irithel.jpg', 2),
  ('hero_banner:ixia', 'hero_banner', 'storage://public-banners/heroes/ixia.jpg', 2),
  ('hero_banner:jawhead', 'hero_banner', 'storage://public-banners/heroes/jawhead.jpg', 2),
  ('hero_banner:johnson', 'hero_banner', 'storage://public-banners/heroes/johnson.jpg', 2),
  ('hero_banner:joy', 'hero_banner', 'storage://public-banners/heroes/joy.jpg', 2),
  ('hero_banner:julian', 'hero_banner', 'storage://public-banners/heroes/julian.jpg', 2),
  ('hero_banner:kadita', 'hero_banner', 'storage://public-banners/heroes/kadita.jpg', 2),
  ('hero_banner:kaja', 'hero_banner', 'storage://public-banners/heroes/kaja.jpg', 2),
  ('hero_banner:kalea', 'hero_banner', 'storage://public-banners/heroes/kalea.jpg', 2),
  ('hero_banner:karina', 'hero_banner', 'storage://public-banners/heroes/karina.jpg', 2),
  ('hero_banner:karrie', 'hero_banner', 'storage://public-banners/heroes/karrie.jpg', 2),
  ('hero_banner:khaleed', 'hero_banner', 'storage://public-banners/heroes/khaleed.jpg', 2),
  ('hero_banner:khufra', 'hero_banner', 'storage://public-banners/heroes/khufra.jpg', 2),
  ('hero_banner:kimmy', 'hero_banner', 'storage://public-banners/heroes/kimmy.jpg', 2),
  ('hero_banner:lancelot', 'hero_banner', 'storage://public-banners/heroes/lancelot.jpg', 2),
  ('hero_banner:lapu-lapu', 'hero_banner', 'storage://public-banners/heroes/lapu-lapu.jpg', 2),
  ('hero_banner:leomord', 'hero_banner', 'storage://public-banners/heroes/leomord.jpg', 2),
  ('hero_banner:lesley', 'hero_banner', 'storage://public-banners/heroes/lesley.jpg', 2),
  ('hero_banner:lolita', 'hero_banner', 'storage://public-banners/heroes/lolita.jpg', 2),
  ('hero_banner:lukas', 'hero_banner', 'storage://public-banners/heroes/lukas.jpg', 2),
  ('hero_banner:lunox', 'hero_banner', 'storage://public-banners/heroes/lunox.jpg', 2),
  ('hero_banner:luo-yi', 'hero_banner', 'storage://public-banners/heroes/luo-yi.jpg', 2),
  ('hero_banner:lylia', 'hero_banner', 'storage://public-banners/heroes/lylia.jpg', 2),
  ('hero_banner:marcel', 'hero_banner', 'storage://public-banners/heroes/marcel.jpg', 2),
  ('hero_banner:martis', 'hero_banner', 'storage://public-banners/heroes/martis.jpg', 2),
  ('hero_banner:masha', 'hero_banner', 'storage://public-banners/heroes/masha.jpg', 2),
  ('hero_banner:mathilda', 'hero_banner', 'storage://public-banners/heroes/mathilda.jpg', 2),
  ('hero_banner:melissa', 'hero_banner', 'storage://public-banners/heroes/melissa.jpg', 2),
  ('hero_banner:minotaur', 'hero_banner', 'storage://public-banners/heroes/minotaur.jpg', 2),
  ('hero_banner:minsitthar', 'hero_banner', 'storage://public-banners/heroes/minsitthar.jpg', 2),
  ('hero_banner:moskov', 'hero_banner', 'storage://public-banners/heroes/moskov.jpg', 2),
  ('hero_banner:nana', 'hero_banner', 'storage://public-banners/heroes/nana.jpg', 2),
  ('hero_banner:natalia', 'hero_banner', 'storage://public-banners/heroes/natalia.jpg', 2),
  ('hero_banner:natan', 'hero_banner', 'storage://public-banners/heroes/natan.jpg', 2),
  ('hero_banner:nolan', 'hero_banner', 'storage://public-banners/heroes/nolan.jpg', 2),
  ('hero_banner:novaria', 'hero_banner', 'storage://public-banners/heroes/novaria.jpg', 2),
  ('hero_banner:obsidia', 'hero_banner', 'storage://public-banners/heroes/obsidia.jpg', 2),
  ('hero_banner:odette', 'hero_banner', 'storage://public-banners/heroes/odette.jpg', 2),
  ('hero_banner:paquito', 'hero_banner', 'storage://public-banners/heroes/paquito.jpg', 2),
  ('hero_banner:pharsa', 'hero_banner', 'storage://public-banners/heroes/pharsa.jpg', 2),
  ('hero_banner:phoveus', 'hero_banner', 'storage://public-banners/heroes/phoveus.jpg', 2),
  ('hero_banner:popol-and-kupa', 'hero_banner', 'storage://public-banners/heroes/popol-and-kupa.jpg', 2),
  ('hero_banner:roger', 'hero_banner', 'storage://public-banners/heroes/roger.jpg', 2),
  ('hero_banner:ruby', 'hero_banner', 'storage://public-banners/heroes/ruby.jpg', 2),
  ('hero_banner:selena', 'hero_banner', 'storage://public-banners/heroes/selena.jpg', 2),
  ('hero_banner:silvanna', 'hero_banner', 'storage://public-banners/heroes/silvanna.jpg', 2),
  ('hero_banner:sora', 'hero_banner', 'storage://public-banners/heroes/sora.jpg', 2),
  ('hero_banner:sun', 'hero_banner', 'storage://public-banners/heroes/sun.jpg', 2),
  ('hero_banner:suyou', 'hero_banner', 'storage://public-banners/heroes/suyou.jpg', 2),
  ('hero_banner:terizla', 'hero_banner', 'storage://public-banners/heroes/terizla.jpg', 2),
  ('hero_banner:thamuz', 'hero_banner', 'storage://public-banners/heroes/thamuz.jpg', 2),
  ('hero_banner:uranus', 'hero_banner', 'storage://public-banners/heroes/uranus.jpg', 2),
  ('hero_banner:vale', 'hero_banner', 'storage://public-banners/heroes/vale.jpg', 2),
  ('hero_banner:valentina', 'hero_banner', 'storage://public-banners/heroes/valentina.jpg', 2),
  ('hero_banner:valir', 'hero_banner', 'storage://public-banners/heroes/valir.jpg', 2),
  ('hero_banner:vexana', 'hero_banner', 'storage://public-banners/heroes/vexana.jpg', 2),
  ('hero_banner:wanwan', 'hero_banner', 'storage://public-banners/heroes/wanwan.jpg', 2),
  ('hero_banner:x-borg', 'hero_banner', 'storage://public-banners/heroes/x-borg.jpg', 2),
  ('hero_banner:xavier', 'hero_banner', 'storage://public-banners/heroes/xavier.jpg', 2),
  ('hero_banner:yi-sun-shin', 'hero_banner', 'storage://public-banners/heroes/yi-sun-shin.jpg', 2),
  ('hero_banner:yin', 'hero_banner', 'storage://public-banners/heroes/yin.jpg', 2),
  ('hero_banner:yu-zhong', 'hero_banner', 'storage://public-banners/heroes/yu-zhong.jpg', 2),
  ('hero_banner:yve', 'hero_banner', 'storage://public-banners/heroes/yve.jpg', 2),
  ('hero_banner:zetian', 'hero_banner', 'storage://public-banners/heroes/zetian.jpg', 2),
  ('hero_banner:zhask', 'hero_banner', 'storage://public-banners/heroes/zhask.jpg', 2),
  ('hero_banner:zhuxin', 'hero_banner', 'storage://public-banners/heroes/zhuxin.jpg', 2),
  ('hero_banner:zilong', 'hero_banner', 'storage://public-banners/heroes/zilong.jpg', 2)
on conflict (asset_key) do update
  set cdn_url = excluded.cdn_url,
      version = greatest(public.remote_media_assets.version, excluded.version),
      updated_at = now();

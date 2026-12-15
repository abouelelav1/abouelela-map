-- =====================================================================================
-- MOBA PRO — Migration 012: private Supabase Storage buckets for evidence uploads
--
--   verification-screenshots  seasonal verification screenshots (profile page)
--   payment-receipts          InstaPay / Vodafone Cash / Fawry transfer receipts
--   match-evidence            tournament result & dispute screenshots
--
-- Every object lives under "<user id>/<file>". The owner can upload and read their own files,
-- admins can read and delete everything, nobody else can see them. No public URLs: the admin
-- dashboard opens files through short-lived signed URLs. Objects are immutable (no update).
-- =====================================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('verification-screenshots', 'verification-screenshots', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('payment-receipts', 'payment-receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('match-evidence', 'match-evidence', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "private evidence: owner upload" on storage.objects;
create policy "private evidence: owner upload" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('verification-screenshots', 'payment-receipts', 'match-evidence')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "private evidence: owner or admin read" on storage.objects;
create policy "private evidence: owner or admin read" on storage.objects for select to authenticated
  using (
    bucket_id in ('verification-screenshots', 'payment-receipts', 'match-evidence')
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin())
  );

drop policy if exists "private evidence: admin delete" on storage.objects;
create policy "private evidence: admin delete" on storage.objects for delete to authenticated
  using (
    bucket_id in ('verification-screenshots', 'payment-receipts', 'match-evidence')
    and public.is_admin()
  );

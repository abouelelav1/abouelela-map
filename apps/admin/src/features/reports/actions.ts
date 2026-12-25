'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { requireAdmin } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { parseDecision } from './domain/reports';
import { removeReportedPicture } from '@/features/community/repository';

import { resolveReport } from './repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function resolveReportAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get('id') ?? '');
  if (!UUID.test(id)) redirect('/reports?error=not_found');
  const parsed = parseDecision(String(fd.get('decision') ?? ''), String(fd.get('note') ?? ''));
  if (!parsed.ok) redirect(`/reports?error=${parsed.error}`);
  const db = await createSupabaseServerClient();
  if (!db) redirect('/not-configured');
  const res = await resolveReport(db, id, parsed.data);
  if (!res.ok) redirect(`/reports?error=${res.error}`);
  revalidatePath('/reports');
  if (parsed.data.remove && !(await removeReportedPicture(db, id))) redirect('/reports?error=file_left');
  redirect('/reports?notice=decided');
}

'use server';

import { revalidatePath } from 'next/cache';

import { can } from '@/lib/auth/roles';
import { requireAdmin } from '@/lib/auth/session';
import type { DbError } from '@/lib/db/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import {
  buildDataVersionWrite,
  normalizeChangelog,
  validateDatasetJson,
  type SnapshotSummary,
  type SnapshotValidationIssue,
} from './domain/snapshot';
import { getNextDataVersionNumber, publishDataVersion } from './repository';

export interface SnapshotImportState {
  status: 'idle' | 'invalid' | 'error' | 'published';
  issues: SnapshotValidationIssue[];
  dbError: DbError | null;
  published: { version: number; checksum: string; summary: SnapshotSummary } | null;
  nonce: number;
}

export async function importAndPublishSnapshotAction(prev: SnapshotImportState, fd: FormData): Promise<SnapshotImportState> {
  const { user, role } = await requireAdmin();
  const nextNonce = prev.nonce + 1;

  if (!can(role, 'content.publish')) {
    return { status: 'error', issues: [], dbError: 'forbidden', published: null, nonce: nextNonce };
  }

  const db = await createSupabaseServerClient();
  if (!db) {
    return { status: 'error', issues: [], dbError: 'network', published: null, nonce: nextNonce };
  }

  const uploaded = fd.get('dataset_file');
  const pasted = String(fd.get('dataset_json') ?? '');
  let rawJson = pasted;

  if (uploaded instanceof File && uploaded.size > 0) {
    rawJson = await uploaded.text();
  }

  const validated = validateDatasetJson(rawJson);
  if (!validated.ok) {
    return { status: 'invalid', issues: validated.issues, dbError: null, published: null, nonce: nextNonce };
  }

  const nextVersionRes = await getNextDataVersionNumber(db);
  if (!nextVersionRes.ok) {
    return { status: 'error', issues: [], dbError: nextVersionRes.error, published: null, nonce: nextNonce };
  }

  const changelog = normalizeChangelog(String(fd.get('changelog_en') ?? ''), String(fd.get('changelog_ar') ?? ''));
  const write = buildDataVersionWrite({
    dataset: validated.dataset,
    nextVersion: nextVersionRes.data,
    publishedBy: user.id,
    changelog,
  });

  const saved = await publishDataVersion(db, write);
  if (!saved.ok) {
    return { status: 'error', issues: [], dbError: saved.error, published: null, nonce: nextNonce };
  }

  revalidatePath('/', 'layout');
  revalidatePath('/snapshots');

  return {
    status: 'published',
    issues: [],
    dbError: null,
    published: {
      version: saved.data.version,
      checksum: saved.data.checksum,
      summary: validated.summary,
    },
    nonce: nextNonce,
  };
}

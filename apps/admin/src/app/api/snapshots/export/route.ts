import { gameDatasetSchema } from '@abouelela/shared';
import { NextResponse } from 'next/server';

import { exportPublishedDataset } from '@/features/snapshots/repository';
import { can } from '@/lib/auth/roles';
import { getSessionState } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Admin-only GET endpoint exporting the current published game dataset as downloadable JSON
 * conforming to `gameDatasetSchema`.
 */
export async function GET(): Promise<Response> {
  const session = await getSessionState();
  if (session.status !== 'admin') {
    const status = session.status === 'no_role' ? 403 : 401;
    return NextResponse.json({ error: status === 403 ? 'Forbidden' : 'Unauthorized' }, { status });
  }
  if (!can(session.session.role, 'content.read')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const db = await createSupabaseServerClient();
  if (!db) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 503 });
  }

  const exported = await exportPublishedDataset(db);
  if (!exported.ok) {
    return NextResponse.json({ error: exported.error }, { status: 500 });
  }

  const validated = gameDatasetSchema.safeParse(exported.data);
  if (!validated.success) {
    return NextResponse.json(
      {
        error: 'Exported dataset failed schema validation',
        issues: validated.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 422 },
    );
  }

  const body = JSON.stringify(validated.data, null, 2);
  const filename = `abouelela-dataset-v${validated.data.meta.dataVersion}.json`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

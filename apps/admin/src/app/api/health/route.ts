import { NextResponse } from 'next/server';

import { getSessionState } from '@/lib/auth/session';

/** For the dot in the sidebar. The session check itself asks Supabase twice, so its answer is the health check. */
export async function GET(): Promise<Response> {
  const state = await getSessionState();
  return NextResponse.json({ ok: state.status === 'admin' }, { status: state.status === 'admin' ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}

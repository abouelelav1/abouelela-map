import { NextResponse, type NextRequest } from 'next/server';

import { ROUTES } from '@/lib/auth/access';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** POST only: a link or image tag on another site cannot sign an admin out. */
export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  return NextResponse.redirect(new URL(ROUTES.login, request.url), { status: 303 });
}

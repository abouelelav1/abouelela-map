import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { BrandMark } from '@/components/ui';
import { isSharedKind, sharedHero, sharedPlayer, sharedPost, type SharedThing } from '@/features/share/shared';
import { readSupabaseConfig } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type Params = Promise<{ kind: string; id: string }>;

const load = cache(async (kind: string, id: string): Promise<SharedThing | null> => {
  if (!isSharedKind(kind)) return null;
  if (kind === 'hero') return sharedHero(id);
  if (kind === 'post') return sharedPost(id);
  if (!/^\d{1,12}$/.test(id)) return null;
  const db = await createSupabaseServerClient();
  const { data } = db ? await db.rpc('get_player_card', { p_player_number: Number(id) }).maybeSingle() : { data: null };
  return sharedPlayer(id, data as Parameters<typeof sharedPlayer>[1]);
});

/** Our own copy of the hero's banner; null for the rest. */
function banner(thing: SharedThing): string | null {
  const env = readSupabaseConfig();
  return thing.hero && env.ok ? `${env.config.url}/storage/v1/object/public/public-banners/heroes/${thing.hero}.jpg` : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { kind, id } = await params;
  const thing = await load(kind, id);
  if (!thing) return { title: 'MOBA PRO' };
  const picture = banner(thing);
  return {
    title: thing.title,
    description: thing.text,
    openGraph: { title: `${thing.title} · MOBA PRO`, description: thing.text, siteName: 'MOBA PRO', locale: 'ar_EG', type: 'website', images: picture ? [{ url: picture }] : undefined },
    twitter: { card: picture ? 'summary_large_image' : 'summary' },
  };
}

/** Public page behind a link shared from the app. */
export default async function SharedPage({ params }: { params: Params }) {
  const { kind, id } = await params;
  const thing = await load(kind, id);
  if (!thing) notFound();
  const picture = banner(thing);
  return (
    <main dir="rtl" lang="ar" className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-6 px-5 py-10 text-center">
      <div className="flex items-center gap-3">
        <BrandMark size={44} priority />
        <p className="font-display text-lg font-bold tracking-wide">MOBA PRO</p>
      </div>
      <div className="card w-full overflow-hidden">
        {picture ? <img loading="lazy" decoding="async" src={picture} alt="" className="aspect-video w-full object-cover" /> : null}
        <div className="space-y-2 p-6">
          <h1 className="text-2xl font-extrabold text-ink">{thing.title}</h1>
          <p className="leading-7 text-muted">{thing.text}</p>
        </div>
      </div>
      <a href={thing.app} className="w-full rounded-lg bg-amber-500 px-6 py-3 text-lg font-bold text-black">
        افتح في التطبيق
      </a>
      <p className="text-sm text-muted">لو التطبيق مش عندك: لسه في مرحلة التجربة ومش متاح للتحميل العام.</p>
      <p className="text-xs text-muted">MOBA PRO تطبيق مستقل وغير رسمي. صور اللعبة ملك Moonton.</p>
    </main>
  );
}

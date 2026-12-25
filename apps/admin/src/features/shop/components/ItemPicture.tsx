'use client';

import { useState } from 'react';

import { cx } from '@/components/ui';

import { pictureOf, type PicturedItem } from '../domain/list';

/** The item's own picture; its colours when it has none or the picture does not load. */
export function ItemPicture({ item, small }: { item: PicturedItem; small?: boolean }) {
  const src = pictureOf(item);
  const [failed, setFailed] = useState<string | null>(null);
  const p = item.preview_config_json;
  if (src && failed !== src) {
    const wide = item.type === 'profile_theme' || item.type === 'banner';
    return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)} className={cx('size-full', wide ? 'object-cover' : small ? 'object-contain' : 'object-contain p-2')} />;
  }
  const colours = p.stops?.length ? p.stops : ['#2A2444', '#141222'];
  return (
    <span aria-hidden className="flex size-full items-center justify-center">
      <span className={cx('flex items-center justify-center rounded-lg px-3 font-bold', small ? 'size-9 text-xs' : 'h-16 min-w-24 text-xl')} style={{ background: `linear-gradient(135deg, ${colours.join(', ')})`, color: p.textColor ?? '#fff' }}>
        {p.textColor || item.type === 'name_style' ? 'Aa' : ''}
      </span>
    </span>
  );
}

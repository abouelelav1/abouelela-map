import { buildSchema, type Build } from '@abouelela/shared';

const PREFIX = 'AMB1.';

type Compact = [
  heroId: string,
  title: string,
  itemIds: string[],
  emblemId: string | null,
  talentIds: string[],
  spellId: string | null,
  spareIds: string[],
  skillPriority: string[],
  lane: string | null,
  gameVersionId: string,
];

const toBase64Url = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (code: string) => {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((code.length + 3) % 4);
  const binary = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
};

/** Compact, URL-safe build code that anyone can paste into the app ("AMB1.…"). Notes are not included. */
export function encodeBuildCode(build: Build, locale: 'ar' | 'en'): string {
  const compact: Compact = [
    build.heroId,
    build.title[locale],
    build.itemIds,
    build.emblemId,
    build.emblemTalentIds,
    build.battleSpellId,
    build.spareItemIds,
    build.skillPriority,
    build.lane,
    build.gameVersionId,
  ];
  return PREFIX + toBase64Url(JSON.stringify(compact));
}

/**
 * Decodes a pasted build code into a community build with a fresh id. Returns null for anything
 * malformed — codes come from other people and are never trusted.
 */
export function decodeBuildCode(code: string, newId: string): Build | null {
  const trimmed = code.trim();
  if (!trimmed.startsWith(PREFIX) || trimmed.length > 2000) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(trimmed.slice(PREFIX.length))) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== 10) return null;
    const [heroId, title, itemIds, emblemId, talentIds, spellId, spareIds, skillPriority, lane, gameVersionId] = parsed as Compact;
    const result = buildSchema.safeParse({
      id: newId,
      heroId,
      title: { en: title, ar: title },
      notes: null,
      lane,
      emblemId,
      emblemTalentIds: talentIds,
      battleSpellId: spellId,
      itemIds,
      spareItemIds: spareIds,
      skillPriority,
      dataSource: 'community',
      gameVersionId,
    });
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** Plain-text build for chat apps (WhatsApp, Discord) + the import code. */
export function buildShareText(input: {
  heroName: string;
  title: string;
  itemNames: string[];
  emblemName?: string | null;
  spellName?: string | null;
  totalCost: number;
  code: string;
  labels: { items: string; emblem: string; spell: string; cost: string; importHint: string };
}): string {
  const lines = [
    `${input.heroName} — ${input.title}`,
    `${input.labels.items}: ${input.itemNames.map((n, i) => `${i + 1}. ${n}`).join(' · ')}`,
    input.emblemName ? `${input.labels.emblem}: ${input.emblemName}` : null,
    input.spellName ? `${input.labels.spell}: ${input.spellName}` : null,
    `${input.labels.cost}: ${input.totalCost}`,
    '',
    `${input.labels.importHint}`,
    input.code,
  ];
  return lines.filter((l): l is string => l !== null).join('\n');
}

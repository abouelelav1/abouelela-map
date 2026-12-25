/** Reads the official patch notes of one hero into parts that are easy to look at. */
import { patchPartAr, type PatchChange } from './stats';

export type ChangeKind = 'buff' | 'nerf' | 'adjust';
export type PatchFilter = 'all' | ChangeKind;
export const PATCH_FILTERS: readonly PatchFilter[] = ['all', 'buff', 'nerf', 'adjust'];
export const isPatchFilter = (v: unknown): v is PatchFilter => (PATCH_FILTERS as readonly unknown[]).includes(v);

export type PatchLine =
  /** A number that changed: what it was, and what it is now. */
  | { kind: 'value'; label: string; from: string; to: string }
  | { kind: 'new' | 'removed' | 'text'; text: string };
export interface PatchPart {
  /** "Skill 1"; null for lines before the first heading. */
  name: string | null;
  direction: ChangeKind;
  lines: PatchLine[];
}

const ARROW: Record<string, ChangeKind> = { '↑': 'buff', '↓': 'nerf', '~': 'adjust' };

function readLine(line: string): PatchLine {
  const effect = /^(New|Removed) Effect:\s*(.+)$/i.exec(line);
  if (effect) return { kind: effect[1]!.toLowerCase() as 'new' | 'removed', text: effect[2]! };
  const change = /^(.+?):\s*(.+?)\s*>>\s*(.+)$/.exec(line);
  if (change) return { kind: 'value', label: change[1]!.trim(), from: change[2]!.trim(), to: change[3]!.trim() };
  const bare = /^(.+?)\s*>>\s*(.+)$/.exec(line);
  return bare ? { kind: 'value', label: '', from: bare[1]!.trim(), to: bare[2]!.trim() } : { kind: 'text', text: line };
}

/** `reason` is the developers' note above the first heading. */
export function readPatch(lines: readonly string[]): { reason: string | null; parts: PatchPart[] } {
  const parts: PatchPart[] = [];
  const reason: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const head = /^\[(.+?)\]\s*(?:\(([↑↓~])\))?$/.exec(line);
    if (head) parts.push({ name: head[1]!, direction: ARROW[head[2] ?? '~'] ?? 'adjust', lines: [] });
    else if (parts.length > 0) parts.at(-1)!.lines.push(readLine(line));
    else {
      const read = readLine(line);
      if (read.kind === 'value') parts.push({ name: null, direction: 'adjust', lines: [read] });
      else reason.push(line);
    }
  }
  return { reason: reason.join(' ') || null, parts };
}

const LABELS: Readonly<Record<string, string>> = {
  'base damage': 'الضرر الأساسي', damage: 'الضرر', cooldown: 'وقت الانتظار', 'physical bonus': 'زيادة الهجوم', 'magic bonus': 'زيادة الماجيك',
  'enhanced basic attack damage': 'ضرر الضربة المعززة', 'basic attack damage': 'ضرر الضربة العادية', 'attack speed bonus': 'زيادة سرعة الهجوم', 'damage per hit': 'ضرر كل ضربة',
  'base damage per hit': 'الضرر الأساسي لكل ضربة', 'basic regen': 'الهيل الأساسي', 'base regen': 'الهيل الأساسي', 'hp regen': 'استرجاع الدم', shield: 'الدرع', 'base shield': 'الدرع الأساسي',
  'stun duration': 'مدة الـ Stun', 'slow effect': 'الإبطاء', 'base physical attack': 'الهجوم الأساسي', 'max hp increase': 'زيادة أقصى دم', 'base max hp increase': 'زيادة أقصى دم',
  'base magic damage': 'ضرر الماجيك الأساسي', 'base physical damage': 'الضرر الجسدي الأساسي', 'shockwave damage': 'ضرر الموجة', 'explosion base damage': 'ضرر الانفجار', 'continuous base damage': 'الضرر المستمر',
  'detonation damage': 'ضرر التفجير', 'total base damage': 'إجمالي الضرر الأساسي', role: 'الدور',
};
/** A number's name in Arabic; one we do not translate stays as the official notes write it. */
export const patchLabelAr = (label: string): string => LABELS[label.toLowerCase()] ?? label;
/** "Skills 1 and 2" and the names `patchPartAr` knows. */
export const patchNameAr = (name: string): string => (/^Skills 1 and 2$/i.test(name) ? 'المهارتين 1 و2' : patchPartAr(name));

export const countChanges = (changes: readonly PatchChange[]): Record<PatchFilter, number> => ({
  all: changes.length,
  buff: changes.filter((c) => c.direction === 'buff').length,
  nerf: changes.filter((c) => c.direction === 'nerf').length,
  adjust: changes.filter((c) => c.direction === 'adjust').length,
});

const ORDER: Record<ChangeKind, number> = { buff: 0, nerf: 1, adjust: 2 };
/** The player's own heroes first, then who went up, who went down, and who changed; by name inside each. */
export function orderChanges(changes: readonly PatchChange[], filter: PatchFilter, mine: readonly string[] = []): PatchChange[] {
  return changes
    .filter((c) => filter === 'all' || c.direction === filter)
    .sort((a, b) => Number(mine.includes(b.slug)) - Number(mine.includes(a.slug)) || ORDER[a.direction] - ORDER[b.direction] || a.name.localeCompare(b.name));
}

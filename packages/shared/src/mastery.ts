import { z } from 'zod';

import { GAME_PHASES, LANES, type GamePhase, type SkillSlot } from './constants';
import { gameVersionIdSchema, heroRoleSchema, localizedTextSchema, slugSchema } from './schemas';

/**
 * Hero mastery plans: how to play a hero in each phase, the combos, what to practise and what each
 * level looks like. Data: seed/hero-mastery.json, checked by `npm run validate-seed`.
 */
export const PLAYSTYLES = ['poke', 'burst', 'engage', 'split_push', 'scaling', 'pick_off', 'peel'] as const;
export type Playstyle = (typeof PLAYSTYLES)[number];
export const PLAYSTYLE_LABELS: Record<Playstyle, { ar: string; en: string }> = {
  poke: { ar: 'Poke — ضرر من بعيد', en: 'Poke' },
  burst: { ar: 'Burst — قتل سريع', en: 'Burst' },
  engage: { ar: 'Engage — فتح الفايت', en: 'Engage' },
  split_push: { ar: 'Split-push — ضغط لاين لوحدك', en: 'Split-push' },
  scaling: { ar: 'Scaling — بيقوى مع الوقت', en: 'Scaling' },
  pick_off: { ar: 'Pick-off — صيد لاعب لوحده', en: 'Pick-off' },
  peel: { ar: 'Peel — حماية الكاري', en: 'Peel' },
};

export const MASTERY_LEVELS = ['beginner', 'intermediate', 'pro', 'master'] as const;
export type MasteryLevel = (typeof MASTERY_LEVELS)[number];
export const MASTERY_LEVEL_LABELS: Record<MasteryLevel, { ar: string; en: string }> = {
  beginner: { ar: 'مبتدئ', en: 'Beginner' },
  intermediate: { ar: 'متوسط', en: 'Intermediate' },
  pro: { ar: 'محترف', en: 'Pro' },
  master: { ar: 'ماستر', en: 'Master' },
};

export const DRILL_MODES = ['practice', 'classic', 'ranked', 'replay'] as const;
export type DrillMode = (typeof DRILL_MODES)[number];
export const DRILL_FOCUS = ['combo', 'timing', 'map', 'farm', 'positioning'] as const;
export type DrillFocus = (typeof DRILL_FOCUS)[number];

/** A skill (written again for its second press), a basic attack, or a battle spell. */
export const comboStepSchema = z.string().regex(/^(s1|s2|s3|ultimate|basic|spell:[a-z0-9]+(-[a-z0-9]+)*)$/, 'must be s1, s2, s3, ultimate, basic or spell:<id>');
export type ComboStep = z.infer<typeof comboStepSchema>;

const text = localizedTextSchema;
const spikeSchema = z.object({ power: z.number().int().min(1).max(5), note: text }).strict();

export const heroMasterySchema = z
  .object({
    heroId: slugSchema,
    /** The patch of the hero's own data this plan was written on. */
    gameVersionId: gameVersionIdSchema,
    dataSource: z.literal('editorial'),
    /** True only after an experienced player of this hero has checked the plan. */
    expertReviewed: z.boolean(),
    tactical: z
      .object({
        role: heroRoleSchema,
        lane: z.enum(LANES),
        playstyles: z.array(z.enum(PLAYSTYLES)).min(1).max(3),
        summary: text,
        spikes: z.object({ early: spikeSchema, mid: spikeSchema, late: spikeSchema }).strict(),
        weaknesses: z.array(text).min(2).max(4),
      })
      .strict(),
    gameplan: z
      .object({
        /** 0–5 minutes */
        early: z.object({ positioning: text, farm: text, rotation: text }).strict(),
        /** 5–12 minutes */
        mid: z.object({ objectives: text, teamfight: text }).strict(),
        /** 12 minutes and later */
        late: z.object({ priorities: text, winCondition: text }).strict(),
      })
      .strict(),
    combos: z
      .array(z.object({ id: slugSchema, level: z.enum(['basic', 'advanced']), name: text, steps: z.array(comboStepSchema).min(2).max(10), when: text }).strict())
      .min(3)
      .max(6),
    drills: z
      .array(
        z
          .object({
            /** Progress is saved by this id: never reuse or rename one. */
            id: slugSchema,
            level: z.enum(MASTERY_LEVELS),
            mode: z.enum(DRILL_MODES),
            focus: z.enum(DRILL_FOCUS),
            title: text,
            how: text,
            /** How the player knows it is done. */
            goal: text,
            comboId: slugSchema.optional(),
          })
          .strict(),
      )
      .min(6)
      .max(12),
    roadmap: z.array(z.object({ level: z.enum(MASTERY_LEVELS), skills: z.array(text).min(2).max(4) }).strict()).length(4),
  })
  .strict();
export type HeroMastery = z.infer<typeof heroMasterySchema>;
export type MasteryDrill = HeroMastery['drills'][number];
export type MasteryCombo = HeroMastery['combos'][number];

export const heroMasteryFileSchema = z.object({ schemaVersion: z.literal(1), plans: z.array(heroMasterySchema) }).strict();
export type HeroMasteryFile = z.infer<typeof heroMasteryFileSchema>;

export const PHASE_MINUTES: Record<GamePhase, { ar: string; en: string }> = {
  early: { ar: 'أول 5 دقايق', en: 'First 5 minutes' },
  mid: { ar: 'من 5 لـ 12 دقيقة', en: '5 to 12 minutes' },
  late: { ar: 'بعد 12 دقيقة', en: 'After 12 minutes' },
};

/** What the plans refer to in the game data. */
export interface MasteryReferences {
  heroes: readonly { id: string; roles: readonly string[]; lanes: readonly string[]; gameVersionId: string }[];
  heroSkills: readonly { heroId: string; slot: SkillSlot }[];
  battleSpells: readonly { id: string }[];
}

const ARABIC = /[\u0600-\u06FF]/;

/** Every problem in the file, in words that say where it is. An empty list means it is safe to ship. */
export function checkMasteryFile(raw: unknown, refs: MasteryReferences): string[] {
  const parsed = heroMasteryFileSchema.safeParse(raw);
  if (!parsed.success) {
    const plans = (raw as { plans?: { heroId?: unknown }[] } | null)?.plans;
    return parsed.error.issues.map((issue) => {
      const [top, index, ...rest] = issue.path;
      const hero = top === 'plans' && typeof index === 'number' ? String(plans?.[index]?.heroId ?? `#${index}`) : null;
      return `${hero ? `${hero}: ${rest.join('.')}` : issue.path.join('.') || 'file'}: ${issue.message}`;
    });
  }
  const errors: string[] = [];
  const heroes = new Map(refs.heroes.map((h) => [h.id, h]));
  const spells = new Set(refs.battleSpells.map((s) => s.id));
  const seenHeroes = new Set<string>();
  const seenText = new Map<string, string>();

  for (const plan of parsed.data.plans) {
    const say = (message: string) => errors.push(`${plan.heroId}: ${message}`);
    if (seenHeroes.has(plan.heroId)) say('has two plans');
    seenHeroes.add(plan.heroId);
    const hero = heroes.get(plan.heroId);
    if (!hero) {
      say('is not a hero in mlbb-seed.json');
      continue;
    }
    if (!hero.roles.includes(plan.tactical.role)) say(`tactical.role "${plan.tactical.role}" is not one of the hero's roles (${hero.roles.join(', ')})`);
    if (!hero.lanes.includes(plan.tactical.lane)) say(`tactical.lane "${plan.tactical.lane}" is not one of the hero's lanes (${hero.lanes.join(', ')})`);
    if (hero.gameVersionId !== plan.gameVersionId) say(`written for ${plan.gameVersionId}, but the hero's data is ${hero.gameVersionId}: read the plan again, then update gameVersionId`);

    const slots = new Set<string>(refs.heroSkills.filter((s) => s.heroId === plan.heroId).map((s) => s.slot));
    const unique = (ids: string[], what: string) => ids.forEach((id, i) => ids.indexOf(id) !== i && say(`two ${what} are called "${id}"`));
    unique(plan.combos.map((c) => c.id), 'combos');
    unique(plan.drills.map((d) => d.id), 'drills');
    for (const combo of plan.combos)
      for (const step of combo.steps) {
        const spell = step.startsWith('spell:') ? step.slice(6) : null;
        if (spell !== null ? !spells.has(spell) : step !== 'basic' && !slots.has(step)) say(`combo "${combo.id}" uses "${step}", which this hero does not have`);
      }
    for (const level of ['basic', 'advanced'] as const) if (!plan.combos.some((c) => c.level === level)) say(`has no ${level} combo`);
    for (const drill of plan.drills) if (drill.comboId && !plan.combos.some((c) => c.id === drill.comboId)) say(`drill "${drill.id}" points to a missing combo "${drill.comboId}"`);
    for (const level of MASTERY_LEVELS) if (!plan.drills.some((d) => d.level === level)) say(`has no drill for level "${level}"`);
    if (plan.roadmap.some((r, i) => r.level !== MASTERY_LEVELS[i])) say(`roadmap must go ${MASTERY_LEVELS.join(' → ')}`);

    const walk = (value: unknown, path: string): void => {
      if (typeof value !== 'object' || value === null) return;
      const t = value as { ar?: unknown; en?: unknown };
      if (typeof t.ar === 'string' && typeof t.en === 'string') {
        if (!ARABIC.test(t.ar)) say(`${path}.ar has no Arabic`);
        if (ARABIC.test(t.en)) say(`${path}.en has Arabic letters`);
        // The same sentence under two heroes means the plan was copied, not written.
        for (const s of [t.ar, t.en])
          if (s.length >= 40) {
            const before = seenText.get(s);
            if (before) say(`${path} repeats ${before}`);
            else seenText.set(s, `${plan.heroId}.${path}`);
          }
        return;
      }
      for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k);
    };
    walk(plan, '');
  }
  return errors;
}

export interface MasteryProgress {
  done: number;
  total: number;
  percent: number;
  /** The level being worked on; `master` stays once everything is done. */
  level: MasteryLevel;
  complete: boolean;
}
/** A level opens when every drill of the levels below it is done. Unknown ids are ignored. */
export function masteryProgress(drills: readonly Pick<MasteryDrill, 'id' | 'level'>[], doneIds: Iterable<string>): MasteryProgress {
  const ids = new Set(doneIds);
  const done = drills.filter((d) => ids.has(d.id)).length;
  const open = MASTERY_LEVELS.find((level) => drills.some((d) => d.level === level && !ids.has(d.id)));
  return { done, total: drills.length, percent: drills.length ? Math.round((done / drills.length) * 100) : 0, level: open ?? 'master', complete: drills.length > 0 && !open };
}

/** Phases in order, for screens that list the game plan. */
export const MASTERY_PHASES = GAME_PHASES;

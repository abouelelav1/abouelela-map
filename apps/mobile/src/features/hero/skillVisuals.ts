import type { Ionicons } from '@expo/vector-icons';
import type { SkillSlot } from '@abouelela/shared';

import { colors } from '@/theme';

/** Accent per skill slot, shared by the Skills tab and the guide's upgrade-priority row. */
export const SLOT_COLORS: Record<SkillSlot, string> = {
  passive: colors.textSecondary,
  s1: '#38BDF8',
  s2: colors.success,
  s3: colors.primaryHover,
  ultimate: colors.goldHighlight,
};

/** Short in-game labels; kept in English in both locales (players use these terms as-is). */
export const SLOT_SHORT: Record<SkillSlot, string> = {
  passive: 'P',
  s1: 'S1',
  s2: 'S2',
  s3: 'S3',
  ultimate: 'ULT',
};

export const SLOT_ICONS: Record<SkillSlot, keyof typeof Ionicons.glyphMap> = {
  passive: 'infinite',
  s1: 'flash',
  s2: 'flame',
  s3: 'water',
  ultimate: 'star',
};

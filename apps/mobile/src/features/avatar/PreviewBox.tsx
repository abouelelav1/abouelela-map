import * as ImagePicker from 'expo-image-picker';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/AppText';
import { CategoryTabs } from '@/components/ui/CategoryTabs';
import { ChamferBox } from '@/components/ui/ChamferBox';
import { GradientButton } from '@/components/ui/GradientButton';
import { useLiveSkinTrialStore } from '@/stores/liveSkinTrialStore';
import { TRIAL_VIDEO } from '@/domain/cosmetics/live';
import { colors, fontSize, fontWeight, spacing, tactical } from '@/theme';

import { FrameMeter } from './FrameMeter';

const SAMPLE = require('../../../assets/live/sample.webp') as number;
const TABS = ['live', 'skins', 'stages', 'upgrade'] as const;
type PreviewTab = (typeof TABS)[number];

/** The owner's review tools in one closed box, one at a time. Never in the public release. */
export function PreviewBox({ skins, stages, upgrade }: { skins: ReactNode; stages: ReactNode; upgrade: ReactNode }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PreviewTab>('live');
  const Arrow = open ? ChevronUp : ChevronDown;
  return (
    <ChamferBox cut={8} style={styles.box}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.head}>
        <Text style={styles.title}>{t('cosmetics.studio.previewTools')}</Text>
        <Arrow size={20} color={colors.goldHighlight} />
      </Pressable>
      {open ? (
        <>
          <CategoryTabs<PreviewTab> tabs={TABS.map((value) => ({ value, label: t(`cosmetics.studio.previewTabs.${value}`) }))} value={tab} onChange={setTab} />
          {tab === 'live' ? <LiveTrial /> : tab === 'skins' ? skins : tab === 'stages' ? stages : upgrade}
        </>
      ) : null}
    </ChamferBox>
  );
}

/** Plays the sample loop, or a file from the phone, on the profile, the shop and Home. */
function LiveTrial() {
  const { t } = useTranslation();
  const source = useLiveSkinTrialStore((s) => s.source);
  const setSource = useLiveSkinTrialStore((s) => s.setSource);
  const [note, setNote] = useState<string | null>(null);
  const pick = async () => {
    setNote(null);
    try {
      // Untouched original: any edit or lower quality would flatten the animation to one frame.
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], allowsEditing: false, quality: 1, exif: false });
      const asset = result.assets?.[0];
      if (!result.canceled && asset) setSource(asset.type === 'video' ? `${TRIAL_VIDEO}${asset.uri}` : asset.uri);
    } catch {
      setNote(t('cosmetics.studio.live.failed'));
    }
  };
  return (
    <View style={styles.col}>
      <Text style={styles.text}>{t('cosmetics.studio.live.about')}</Text>
      <View style={styles.row}>
        <View style={styles.flex}><GradientButton label={t('cosmetics.studio.live.sample')} variant={source === SAMPLE ? 'ghost' : 'gold'} onPress={() => setSource(SAMPLE)} disabled={source === SAMPLE} /></View>
        <View style={styles.flex}><GradientButton label={t('cosmetics.studio.live.pick')} variant="ghost" onPress={() => void pick()} /></View>
      </View>
      {source !== null ? <GradientButton label={t('cosmetics.studio.live.stop')} variant="ghost" onPress={() => setSource(null)} /> : null}
      {note ? <Text style={styles.bad}>{note}</Text> : null}
      <FrameMeter />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  title: { color: colors.goldHighlight, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  col: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  bad: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'left', borderColor: tactical.steel },
});

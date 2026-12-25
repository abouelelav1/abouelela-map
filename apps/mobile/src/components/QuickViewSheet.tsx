import { Ionicons } from '@expo/vector-icons';
import type { BattleSpell, Emblem, Item } from '@abouelela/shared';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AssetImage, DataSourceBadge, ItemIcon, RoleBadge } from '@/components/ui';
import { useLocalized } from '@/hooks/useLocalized';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

import { StatList } from './StatList';
import { Text } from '@/components/ui/AppText';

export type QuickViewTarget =
  | { type: 'item'; item: Item }
  | { type: 'emblem'; emblem: Emblem }
  | { type: 'spell'; spell: BattleSpell };

interface QuickViewSheetProps {
  target: QuickViewTarget | null;
  onClose: () => void;
}

/** Bottom sheet with the essentials of an item, emblem or battle spell. Works fully offline. */
export function QuickViewSheet({ target, onClose }: QuickViewSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={target !== null} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.handle} />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {target?.type === 'item' ? <ItemBody item={target.item} /> : null}
          {target?.type === 'emblem' ? <EmblemBody emblem={target.emblem} /> : null}
          {target?.type === 'spell' ? <SpellBody spell={target.spell} /> : null}
        </ScrollView>
        {target?.type === 'item' ? (
          <Pressable
            onPress={() => {
              const id = target.item.id;
              onClose();
              router.push({ pathname: '/items/[id]', params: { id } });
            }}
            accessibilityRole="link"
            style={styles.guideButton}
          >
            <Text style={styles.guideText}>{t('quickView.openGuide')}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={onClose} accessibilityRole="button" style={styles.closeButton}>
          <Text style={styles.closeText}>{t('common.close')}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

function Header({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle: string }) {
  return (
    <View style={styles.header}>
      {icon}
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

function Block({ title, children, tone }: { title: string; children: ReactNode; tone?: 'good' | 'bad' }) {
  const color = tone === 'good' ? colors.success : tone === 'bad' ? colors.danger : colors.goldHighlight;
  return (
    <View style={styles.block}>
      <Text style={[styles.blockTitle, { color }]}>{title}</Text>
      {children}
    </View>
  );
}

function ItemBody({ item }: { item: Item }) {
  const { t } = useTranslation();
  const l = useLocalized();
  return (
    <>
      <Header
        icon={<ItemIcon item={item} size={56} />}
        title={l(item.name)}
        subtitle={`${t(`itemCategory.${item.category}`)} · ${t('ui.gold', { price: item.price })}`}
      />
      <DataSourceBadge source={item.dataSource} gameVersionId={item.gameVersionId} />
      {item.stats.length ? (
        <Block title={t('quickView.stats')}>
          <StatList stats={item.stats} />
        </Block>
      ) : null}
      {item.passive ? (
        <Block title={`${t('quickView.passive')} — ${l(item.passive.name)}`}>
          {item.passive.description ? <Text style={styles.body}>{l(item.passive.description)}</Text> : null}
        </Block>
      ) : null}
      {item.whenToBuy ? (
        <Block title={t('quickView.whenToBuy')} tone="good">
          <Text style={styles.body}>{l(item.whenToBuy)}</Text>
        </Block>
      ) : null}
      {item.whenNotToBuy ? (
        <Block title={t('quickView.whenNotToBuy')} tone="bad">
          <Text style={styles.body}>{l(item.whenNotToBuy)}</Text>
        </Block>
      ) : null}
    </>
  );
}

function EmblemBody({ emblem }: { emblem: Emblem }) {
  const { t } = useTranslation();
  const l = useLocalized();
  return (
    <>
      <Header
        icon={
          <View style={styles.roundIcon}>
            <AssetImage slot="emblem" id={emblem.id} fallback={<Ionicons name="ribbon" size={28} color={colors.primaryHover} />} style={StyleSheet.absoluteFill} />
          </View>
        }
        title={l(emblem.name)}
        subtitle={l(emblem.description)}
      />
      <DataSourceBadge source={emblem.dataSource} gameVersionId={emblem.gameVersionId} />
      {emblem.recommendedRoles.length ? (
        <Block title={t('quickView.recommendedFor')}>
          <View style={styles.wrapRow}>
            {emblem.recommendedRoles.map((r) => (
              <RoleBadge key={r} role={r} />
            ))}
          </View>
        </Block>
      ) : null}
      <Block title={t('quickView.attributes')}>
        <StatList stats={emblem.attributes} />
      </Block>
      <Block title={t('quickView.talents')}>
        <View style={styles.talents}>
          {emblem.talents.map((talent) => (
            <View key={talent.id} style={styles.talent}>
              <Text style={styles.talentName}>
                {l(talent.name)} <Text style={styles.talentTier}>· {t('quickView.talentTier', { tier: talent.tier })}</Text>
              </Text>
              <Text style={styles.body}>{l(talent.description)}</Text>
            </View>
          ))}
        </View>
      </Block>
    </>
  );
}

function SpellBody({ spell }: { spell: BattleSpell }) {
  const { t } = useTranslation();
  const l = useLocalized();
  return (
    <>
      <Header
        icon={
          <View style={styles.roundIcon}>
            <AssetImage slot="spell" id={spell.id} fallback={<Ionicons name="flash" size={28} color={colors.goldHighlight} />} style={StyleSheet.absoluteFill} />
          </View>
        }
        title={l(spell.name)}
        subtitle={`${t('quickView.cooldown')}: ${t('quickView.seconds', { value: spell.cooldownSeconds })}`}
      />
      <DataSourceBadge source={spell.dataSource} gameVersionId={spell.gameVersionId} />
      <Text style={styles.body}>{l(spell.description)}</Text>
      {spell.recommendedRoles.length ? (
        <Block title={t('quickView.recommendedFor')}>
          <View style={styles.wrapRow}>
            {spell.recommendedRoles.map((r) => (
              <RoleBadge key={r} role={r} />
            ))}
          </View>
        </Block>
      ) : null}
      {spell.tips ? (
        <Block title={t('quickView.tip')} tone="good">
          <Text style={styles.body}>{l(spell.tips)}</Text>
        </Block>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    maxHeight: '82%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
  content: { gap: spacing.lg, paddingBottom: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.xl, fontWeight: fontWeight.black, textAlign: 'left' },
  subtitle: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'left' },
  roundIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.goldMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  block: { gap: spacing.sm, backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md },
  blockTitle: { fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  body: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21, textAlign: 'left' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  talents: { gap: spacing.md },
  talent: { gap: 2 },
  talentName: { color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.bold, textAlign: 'left' },
  talentTier: { color: colors.textMuted, fontWeight: fontWeight.regular },
  guideButton: { alignItems: 'center', paddingVertical: spacing.md, marginHorizontal: spacing.lg, marginBottom: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.glowBorder },
  guideText: { color: colors.goldHighlight, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  closeButton: {
    backgroundColor: colors.gold,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  closeText: { color: colors.background, fontSize: fontSize.md, fontWeight: fontWeight.bold },
});

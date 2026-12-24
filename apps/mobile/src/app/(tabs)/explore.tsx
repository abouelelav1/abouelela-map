import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/layout/Screen';
import { Text } from '@/components/ui/AppText';
import { GradientCard } from '@/components/ui/GradientCard';
import { useItems } from '@/db';
import { colors, fontSize, fontWeight, radius, shadow, spacing, roleColors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

interface TileConfig {
  key: string;
  title: string;
  desc: string;
  icon: IconName;
  accent: string;
  href: Href;
  badge?: string;
}

export default function ExploreScreen() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const items = useItems();
  const itemCount = items.data?.length;

  const coreTiles: TileConfig[] = [
    {
      key: 'items',
      title: t('explore.items'),
      desc: t('explore.itemsDesc'),
      icon: 'cube',
      accent: colors.gold,
      href: '/items',
      badge: itemCount === undefined ? undefined : String(itemCount),
    },
    {
      key: 'builds',
      title: t('explore.builds'),
      desc: t('explore.buildsDesc'),
      icon: 'hammer',
      accent: colors.primary,
      href: '/builds',
      badge: '6+2',
    },
    {
      key: 'emblems',
      title: t('explore.emblems'),
      desc: t('explore.emblemsDesc'),
      icon: 'ribbon',
      accent: roleColors.mage,
      href: '/emblems',
      badge: '6',
    },
    {
      key: 'spells',
      title: t('explore.spells'),
      desc: t('explore.spellsDesc'),
      icon: 'flash',
      accent: roleColors.tank,
      href: '/spells',
      badge: '12',
    },
  ];

  const featuredTiles: TileConfig[] = [
    {
      key: 'cosmetics',
      title: t('profile.shop'),
      desc: t('profile.shopDesc'),
      icon: 'diamond',
      accent: colors.primaryHover,
      href: '/cosmetics',
      badge: isAr ? 'ستايل' : 'FLEX',
    },
    {
      key: 'stores',
      title: t('profile.stores'),
      desc: t('profile.storesDesc'),
      icon: 'storefront',
      accent: colors.goldHighlight,
      href: '/stores',
      badge: isAr ? 'عروض' : 'OFFERS',
    },
  ];

  return (
    <Screen title={t('explore.title')} subtitle={t('explore.subtitle')}>
      {/* Ref 06 + 08: Featured Cosmetics & Partner Stores Cards */}
      <Animated.View entering={FadeInDown.duration(300)} style={styles.row}>
        {featuredTiles.map((tile) => (
          <Pressable
            key={tile.key}
            onPress={() => router.push(tile.href)}
            style={({ pressed }) => [styles.half, pressed && styles.pressed]}
          >
            <GradientCard variant="highlight" contentStyle={styles.featuredCard}>
              <View style={styles.topRow}>
                <LinearGradient
                  colors={[`${tile.accent}44`, `${tile.accent}12`]}
                  style={[styles.iconCircle, { borderColor: `${tile.accent}88` }]}
                >
                  <Ionicons name={tile.icon} size={22} color={tile.accent} />
                </LinearGradient>
                {tile.badge ? (
                  <View style={[styles.pill, { borderColor: `${tile.accent}66`, backgroundColor: `${tile.accent}22` }]}>
                    <Text style={[styles.pillText, { color: tile.accent }]}>{tile.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardTitle}>{tile.title}</Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {tile.desc}
              </Text>
            </GradientCard>
          </Pressable>
        ))}
      </Animated.View>

      {/* Ref 04 + 08: 2-Column Game Intelligence Grid */}
      <Animated.View entering={FadeInDown.delay(90).duration(300)} style={styles.grid}>
        {coreTiles.map((tile) => (
          <Pressable
            key={tile.key}
            onPress={() => router.push(tile.href)}
            style={({ pressed }) => [styles.gridCell, pressed && styles.pressed]}
          >
            <GradientCard contentStyle={styles.tileCard}>
              <View style={styles.topRow}>
                <LinearGradient
                  colors={[`${tile.accent}38`, `${tile.accent}0E`]}
                  style={[styles.iconCircle, { borderColor: `${tile.accent}77` }]}
                >
                  <Ionicons name={tile.icon} size={22} color={tile.accent} />
                </LinearGradient>
                {tile.badge ? (
                  <View style={styles.numPill}>
                    <Text numeric style={[styles.numText, { color: tile.accent }]}>
                      {tile.badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardTitle}>{tile.title}</Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {tile.desc}
              </Text>
            </GradientCard>
          </Pressable>
        ))}
      </Animated.View>

      {/* Academy: map, lessons, trainer, roles, glossary, Pro */}
      <Animated.View entering={FadeInDown.delay(130).duration(300)}>
        <Pressable onPress={() => router.push('/academy' as Href)} accessibilityRole="button" style={({ pressed }) => [pressed && styles.pressed]}>
          <GradientCard variant="highlight" contentStyle={styles.laneBanner}>
            <LinearGradient colors={['#2F6E3F', '#173F2E']} style={[styles.iconCircle, { borderColor: '#EDB51C' }]}>
              <Ionicons name="school" size={22} color="#EDB51C" />
            </LinearGradient>
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>{isAr ? 'الأكاديمية' : 'Academy'}</Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {isAr ? 'الخريطة، الدروس، التدريب، الأدوار، القاموس والبرو.' : 'Map, lessons, trainer, roles, glossary and Pro.'}
              </Text>
            </View>
          </GradientCard>
        </Pressable>
      </Animated.View>

      {/* Full-width Roles & Lanes Tactical Guide Card */}
      <Animated.View entering={FadeInDown.delay(160).duration(300)}>
        <Pressable onPress={() => router.push('/lanes')} style={({ pressed }) => [pressed && styles.pressed]}>
          <GradientCard contentStyle={styles.laneBanner}>
            <LinearGradient
              colors={['rgba(16,185,129,0.32)', 'rgba(16,185,129,0.08)']}
              style={[styles.iconCircle, { borderColor: 'rgba(16,185,129,0.65)' }]}
            >
              <Ionicons name="map" size={22} color={colors.success} />
            </LinearGradient>
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>{t('explore.lanes')}</Text>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {t('explore.lanesDesc')}
              </Text>
            </View>
            <View style={styles.numPill}>
              <Text numeric style={[styles.numText, { color: colors.success }]}>
                5
              </Text>
            </View>
          </GradientCard>
        </Pressable>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  featuredCard: { padding: spacing.md, gap: spacing.sm, minHeight: 144 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  gridCell: { width: '47.5%', flexGrow: 1 },
  tileCard: { padding: spacing.md, gap: spacing.sm, minHeight: 138 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  pill: { borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill },
  pillText: { fontSize: fontSize.xs, fontWeight: fontWeight.black, letterSpacing: 0.3 },
  numPill: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  numText: { fontSize: fontSize.xs, fontWeight: fontWeight.black },
  cardTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold, textAlign: 'left' },
  cardDesc: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 17, textAlign: 'left' },
  laneBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
});

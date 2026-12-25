import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import {
  BadgeCheck,
  Bell,
  CheckCheck,
  CreditCard,
  Headphones,
  Megaphone,
  Swords,
  Trophy,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/layout/BackHeader';
import { Text } from '@/components/ui/AppText';
import { ErrorState } from '@/components/ui/ErrorState';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  countUnreadNotifications,
  type InAppNotificationItem,
  type NotificationKind,
} from '@/domain/notifications/rules';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToMyNotifications,
} from '@/services/notifications/notificationsService';
import { colors, fontSize, fontWeight, gradients, radius, spacing } from '@/theme';

function iconForKind(kind: NotificationKind) {
  switch (kind) {
    case 'verification_approved':
    case 'verification_rejected':
      return { Icon: BadgeCheck, color: colors.success };
    case 'payment_approved':
    case 'payment_rejected':
      return { Icon: CreditCard, color: colors.goldHighlight };
    case 'tournament_bracket_ready':
    case 'tournament_reminder':
      return { Icon: Trophy, color: colors.goldHighlight };
    case 'match_resolved':
      return { Icon: Swords, color: colors.primaryHover };
    case 'support_reply':
      return { Icon: Headphones, color: colors.primaryHover };
    default:
      return { Icon: Megaphone, color: colors.goldHighlight };
  }
}

export default function NotificationsInboxScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId } = useAuthSession();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ['notifications', 'inbox', userId],
    enabled: Boolean(userId),
    queryFn: () => fetchMyNotifications(userId),
  });

  useEffect(() => {
    if (!userId) return;
    return subscribeToMyNotifications(userId, () => {
      void qc.invalidateQueries({ queryKey: ['notifications'] });
    });
  }, [userId, qc]);

  const items = query.data ?? [];
  const unread = countUnreadNotifications(items);

  const handleOpen = async (item: InAppNotificationItem) => {
    if (!item.readAt) {
      void markNotificationRead(item.id).then(() => {
        void qc.invalidateQueries({ queryKey: ['notifications'] });
      });
    }
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    if (item.route) {
      router.push(item.route as Href);
    }
  };

  const handleMarkAll = async () => {
    if (!unread) return;
    setBusy(true);
    try {
      await markAllNotificationsRead();
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.invalidateQueries({ queryKey: ['notifications'] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.goldHighlight}
            />
          }
        >
          <BackHeader
            title={isAr ? 'الإشعارات اللحظية' : 'Notifications'}
            subtitle={
              unread > 0
                ? isAr ? `لديك ${unread} إشعار غير مقروء` : `${unread} unread notification(s)`
                : query.data
                  ? isAr ? 'كل التحديثات مقروءة' : 'You are all caught up'
                  : undefined
            }
            accessory={
              unread > 0 ? (
                <Pressable onPress={() => void handleMarkAll()} disabled={busy} style={styles.markAllBtn}>
                  <CheckCheck size={15} color={colors.goldHighlight} />
                  <Text style={styles.markAllText}>{isAr ? 'قراءة الكل' : 'Read All'}</Text>
                </Pressable>
              ) : undefined
            }
          />

          <GradientCard variant="highlight" contentStyle={styles.heroCard}>
            <View style={styles.heroRow}>
              <LinearGradient colors={gradients.gold} style={styles.bellWrap}>
                <Bell size={20} color={colors.background} />
              </LinearGradient>
              <View style={styles.flex}>
                <Text style={styles.heroTitle}>{isAr ? 'تنبيهات MOBA PRO المباشرة' : 'MOBA PRO Live Alerts'}</Text>
                <Text style={styles.heroSub}>
                  {isAr
                    ? 'تصلك هنا لحظياً نتائج التوثيق الموسمي، جداول البطولات، وردود فريق الدعم الفني.'
                    : 'Instant updates for seasonal verification, tournament brackets, matches & support replies.'}
                </Text>
              </View>
            </View>
            {!userId ? (
              <GradientButton
                label={isAr ? 'سجل الدخول لاستلام إشعاراتك' : 'Sign in to view notifications'}
                variant="gold"
                onPress={() => router.push('/auth/login' as Href)}
              />
            ) : null}
          </GradientCard>

          {userId ? (
            query.isPending ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.goldHighlight} />
              </View>
            ) : query.isError && !query.data ? (
              <ErrorState onRetry={() => void query.refetch()} />
            ) : items.length === 0 ? (
              <GradientCard contentStyle={styles.centerBox}>
                <Bell size={30} color={colors.textSecondary} />
                <Text style={styles.emptyTitle}>{isAr ? 'لا توجد إشعارات بعد' : 'No notifications yet'}</Text>
                <Text style={styles.muted}>
                  {isAr
                    ? 'عندما يقبل الأدمن توثيقك أو تبدأ بطولتك أو يصلك رد من الدعم، سيظهر هنا فوراً.'
                    : 'Verification updates, bracket draws and support replies will show up here instantly.'}
                </Text>
              </GradientCard>
            ) : (
              items.map((item, idx) => {
                const { Icon, color } = iconForKind(item.kind);
                const isUnread = !item.readAt;
                return (
                  <Animated.View key={item.id} entering={FadeInDown.delay(idx * 35).duration(220)}>
                    <Pressable
                      onPress={() => void handleOpen(item)}
                      style={({ pressed }) => [pressed && styles.pressed]}
                    >
                      <GradientCard contentStyle={[styles.itemCard, isUnread && styles.itemUnread]}>
                        <View style={styles.itemRow}>
                          <View style={[styles.kindIcon, { borderColor: color }]}>
                            <Icon size={18} color={color} />
                          </View>
                          <View style={styles.flex}>
                            <View style={styles.titleLine}>
                              <Text style={styles.itemTitle}>{isAr ? item.title.ar : item.title.en}</Text>
                              {isUnread ? <View style={styles.unreadDot} /> : null}
                            </View>
                            <Text style={styles.itemBody}>{isAr ? item.body.ar : item.body.en}</Text>
                            <Text style={styles.timeText}>
                              {new Date(item.createdAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-GB')}
                            </Text>
                          </View>
                        </View>
                      </GradientCard>
                    </Pressable>
                  </Animated.View>
                );
              })
            )
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.goldMuted,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
  },
  markAllText: { color: colors.goldHighlight, fontSize: fontSize.xs, fontWeight: fontWeight.bold },
  heroCard: { padding: spacing.lg, gap: spacing.md },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bellWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.text, fontSize: fontSize.lg, fontWeight: fontWeight.black, textAlign: 'left' },
  heroSub: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, textAlign: 'left' },
  centerBox: { padding: spacing.xxl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm, textAlign: 'center' },
  itemCard: { padding: spacing.md },
  itemUnread: { borderWidth: 1, borderColor: 'rgba(245,158,11,0.5)' },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  kindIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  itemTitle: { flex: 1, color: colors.text, fontSize: fontSize.sm, fontWeight: fontWeight.black, textAlign: 'left' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.goldHighlight },
  itemBody: { color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18, marginTop: 3, textAlign: 'left' },
  timeText: { color: colors.textMuted, fontSize: 10, marginTop: 6, textAlign: 'left' },
});

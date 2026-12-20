import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { rankBadgeArt } from '@/assets/uiArt';
import { BackHeader } from '@/components/layout/BackHeader';
import { EmptyState, ErrorState, FormField, SkeletonList } from '@/components/ui';
import { Text } from '@/components/ui/AppText';
import { GradientBackground } from '@/components/ui/GradientBackground';
import { GradientButton } from '@/components/ui/GradientButton';
import { GradientCard } from '@/components/ui/GradientCard';
import {
  BIO_MAX,
  IN_GAME_RANKS,
  LANGUAGE_LABELS,
  PLAY_TIME_LABELS,
  PLAY_TIMES,
  PROFILE_LANGUAGES,
  RANK_LABELS,
  rankBadgeKey,
  SHOWCASE_MAX,
  toggleIn,
  validateDetails,
  type ProfileDetails,
} from '@/domain/progression/profileExtras';
import { useAchievements, useMyProfileDetails, useSaveProfileDetails } from '@/features/progression/hooks';
import { useAuthSession } from '@/hooks/useAuthSession';
import { useLocale } from '@/hooks/useLocale';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Bio, self-reported rank, languages, play times and showcased achievements (shown on the player card). */
export default function ProfileDetailsScreen() {
  const { locale } = useLocale();
  const isAr = locale === 'ar';
  const { userId, ready } = useAuthSession();
  const details = useMyProfileDetails();
  const [form, setForm] = useState<ProfileDetails | null>(null);

  useEffect(() => {
    if (details.data && !form) setForm(details.data);
  }, [details.data, form]);

  let body: ReactNode;
  if (ready && !userId) {
    body = (
      <EmptyState
        icon="person-outline"
        title={isAr ? 'سجّل دخول الأول' : 'Sign in first'}
        actionLabel={isAr ? 'تسجيل الدخول' : 'Sign in'}
        onAction={() => router.push('/auth/login')}
      />
    );
  } else if (details.isError) {
    body = <ErrorState onRetry={() => void details.refetch()} />;
  } else if (!form) {
    body = <SkeletonList count={4} variant="detail" />;
  } else {
    body = <Editor isAr={isAr} form={form} setForm={setForm} />;
  }

  return (
    <GradientBackground>
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <BackHeader title={isAr ? 'تفاصيل البروفايل' : 'Profile details'} />
            {body}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GradientBackground>
  );
}

function Chip({ label, selected, onPress, image }: { label: string; selected: boolean; onPress: () => void; image?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <View style={styles.chipRow}>
        {image ? <Image source={image} style={styles.chipImg} contentFit="contain" /> : null}
        <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
      </View>
    </Pressable>
  );
}

function Editor({ isAr, form, setForm }: { isAr: boolean; form: ProfileDetails; setForm: (f: ProfileDetails) => void }) {
  const save = useSaveProfileDetails();
  const achievements = useAchievements();
  const earned = (achievements.data ?? []).filter((a) => a.earnedAt);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const problem = validateDetails(form);
    if (problem) {
      setError(problem === 'bio_long' ? (isAr ? `النبذة لحد ${BIO_MAX} حرف.` : `Bio up to ${BIO_MAX} characters.`) : null);
      return;
    }
    setError(null);
    try {
      await save.mutateAsync(form);
      router.back();
    } catch {
      setError(isAr ? 'متحفظش. جرّب تاني.' : 'Not saved. Try again.');
    }
  };

  return (
    <>
      <GradientCard contentStyle={styles.card}>
        <FormField
          label={isAr ? `نبذة عنك (لحد ${BIO_MAX} حرف)` : `Bio (up to ${BIO_MAX} characters)`}
          value={form.bio}
          onChangeText={(bio) => setForm({ ...form, bio })}
          maxLength={BIO_MAX}
          placeholder={isAr ? 'مثلاً: جانجلر من القاهرة، بدور على تيم رانكد' : 'e.g. Jungler from Cairo looking for a ranked squad'}
        />
      </GradientCard>

      <GradientCard contentStyle={styles.card}>
        <Text style={styles.title}>{isAr ? 'الرانك في اللعبة' : 'In-game rank'}</Text>
        <Text style={styles.muted}>{isAr ? 'بيظهر على الكارت إنه "بيقول اللاعب".' : 'Shown on your card as self-reported.'}</Text>
        <View style={styles.wrap}>
          <Chip label={isAr ? 'مش عايز أقول' : 'Prefer not to say'} selected={form.inGameRank === null} onPress={() => setForm({ ...form, inGameRank: null })} />
          {IN_GAME_RANKS.map((r) => (
            <Chip
              key={r}
              label={RANK_LABELS[r]}
              image={(() => {
                const key = rankBadgeKey(r);
                return key ? rankBadgeArt[key] : undefined;
              })()}
              selected={form.inGameRank === r}
              onPress={() => setForm({ ...form, inGameRank: r })}
            />
          ))}
        </View>
      </GradientCard>

      <GradientCard contentStyle={styles.card}>
        <Text style={styles.title}>{isAr ? 'بتتكلم إيه؟' : 'Languages'}</Text>
        <View style={styles.wrap}>
          {PROFILE_LANGUAGES.map((l) => (
            <Chip
              key={l}
              label={isAr ? LANGUAGE_LABELS[l].ar : LANGUAGE_LABELS[l].en}
              selected={form.languages.includes(l)}
              onPress={() => setForm({ ...form, languages: toggleIn(form.languages, l, 4) })}
            />
          ))}
        </View>
        <Text style={styles.title}>{isAr ? 'بتلعب إمتى غالباً؟' : 'When do you usually play?'}</Text>
        <View style={styles.wrap}>
          {PLAY_TIMES.map((t) => (
            <Chip
              key={t}
              label={isAr ? PLAY_TIME_LABELS[t].ar : PLAY_TIME_LABELS[t].en}
              selected={form.playTimes.includes(t)}
              onPress={() => setForm({ ...form, playTimes: toggleIn(form.playTimes, t, 4) })}
            />
          ))}
        </View>
      </GradientCard>

      <GradientCard contentStyle={styles.card}>
        <Text style={styles.title}>{isAr ? `إنجازات تعرضها (لحد ${SHOWCASE_MAX})` : `Showcase achievements (up to ${SHOWCASE_MAX})`}</Text>
        {achievements.isPending ? (
          <SkeletonList count={2} />
        ) : earned.length === 0 ? (
          <Text style={styles.muted}>{isAr ? 'لسه مكسبتش إنجازات. اكسب واحد وتقدر تعرضه هنا.' : 'No achievements yet. Earn one to show it here.'}</Text>
        ) : (
          <View style={styles.wrap}>
            {earned.map((a) => (
              <Chip
                key={a.id}
                label={isAr ? a.title.ar : a.title.en}
                selected={form.showcasedAchievementIds.includes(a.id)}
                onPress={() => setForm({ ...form, showcasedAchievementIds: toggleIn(form.showcasedAchievementIds, a.id, SHOWCASE_MAX) })}
              />
            ))}
          </View>
        )}
      </GradientCard>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <GradientButton label={isAr ? 'حفظ' : 'Save'} onPress={() => void submit()} disabled={save.isPending} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { padding: spacing.md, gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: fontWeight.bold },
  muted: { color: colors.textSecondary, fontSize: fontSize.sm },
  error: { color: colors.danger, fontSize: fontSize.sm, textAlign: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primaryMuted },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  chipImg: { width: 28, height: 28 },
  chipText: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  chipTextOn: { color: colors.text },
});

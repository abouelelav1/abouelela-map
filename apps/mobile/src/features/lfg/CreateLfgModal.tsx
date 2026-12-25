import { router, type Href } from 'expo-router';
import { X } from 'lucide-react-native';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { LFG_LIMITS, LFG_RANK_LABELS, LFG_RANKS, LFG_ROLE_LABELS, LFG_ROLES } from '@/domain/lfg/rules';
import { colors, roleColors } from '@/theme';
import { styles } from './styles';
import type { LfgController } from './useLfg';

/** New post form. */
export function CreateLfgModal({ c }: { c: LfgController }) {
  const { isAr, tx, modalOpen, setModalOpen, kind, setKind, teamId, setTeamId, roles, rank, setRank, minMatches, setMinMatches, languages, note, setNote, busy, captainedTeams, toggleRole, toggleLanguage, handlePublish } = c;

  return (
    <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
      <View style={styles.modalBackdrop}>
        <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{isAr ? 'نشر إعلان LFG جديد' : 'Publish LFG Post'}</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Post Kind */}
            <View style={styles.filterRow}>
              <Pressable
                onPress={() => setKind('player_looking_for_team')}
                style={[styles.chip, styles.flex, kind === 'player_looking_for_team' && styles.chipActive]}
              >
                <Text style={[styles.chipText, kind === 'player_looking_for_team' && styles.chipTextActive]}>
                  {isAr ? 'أنا لاعب أبحث عن فريق' : 'Player LFT'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setKind('team_looking_for_player')}
                style={[styles.chip, styles.flex, kind === 'team_looking_for_player' && styles.chipActive]}
              >
                <Text style={[styles.chipText, kind === 'team_looking_for_player' && styles.chipTextActive]}>
                  {isAr ? 'فريقي يبحث عن لاعبين' : 'Team Recruiting'}
                </Text>
              </Pressable>
            </View>

            {/* Team Selector when recruiting */}
            {kind === 'team_looking_for_player' ? (
              captainedTeams.length > 0 ? (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>{isAr ? 'اختر فريقك:' : 'Select your team:'}</Text>
                  <View style={styles.rolesWrap}>
                    {captainedTeams.map((t) => {
                      const active = (teamId ?? captainedTeams[0]?.id) === t.id;
                      return (
                        <Pressable
                          key={t.id}
                          onPress={() => setTeamId(t.id)}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            [{t.tag}] {t.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    setModalOpen(false);
                    router.push('/teams' as Href);
                  }}
                  style={styles.warnBox}
                >
                  <Text style={styles.warnText}>
                    {isAr ? 'لا تقود أي فريق حالياً. اضغط هنا لإنشاء فريق 5v5 أولاً.' : 'You do not captain a team yet. Tap here to create one first.'}
                  </Text>
                </Pressable>
              )
            ) : null}

            {/* Roles */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>
                {isAr ? 'الرولات (اختر 1–5):' : 'Roles (pick 1–5):'} ({roles.length}/5)
              </Text>
              <View style={styles.rolesWrap}>
                {LFG_ROLES.map((r) => {
                  const active = roles.includes(r);
                  return (
                    <Pressable
                      key={r}
                      onPress={() => toggleRole(r)}
                      style={[
                        styles.chip,
                        active && { borderColor: roleColors[r], backgroundColor: colors.goldMuted },
                      ]}
                    >
                      <View style={[styles.roleDot, { backgroundColor: roleColors[r] }]} />
                      <Text style={[styles.chipText, active && { color: colors.text }]}>
                        {tx(LFG_ROLE_LABELS[r])}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Rank */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{isAr ? 'الرتبة الحالية / المطلوبة:' : 'Current / Target Rank:'}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hStrip}>
                {LFG_RANKS.map((rk) => {
                  const active = rank === rk;
                  return (
                    <Pressable
                      key={rk}
                      onPress={() => setRank(rk)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {tx(LFG_RANK_LABELS[rk])}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* Languages + Min Matches */}
            <View style={styles.filterRow}>
              <View style={styles.flex}>
                <Text style={styles.label}>{isAr ? 'لغة التواصل:' : 'Language:'}</Text>
                <View style={styles.filterRow}>
                  {(['ar', 'en'] as const).map((l) => {
                    const active = languages.includes(l);
                    return (
                      <Pressable
                        key={l}
                        onPress={() => toggleLanguage(l)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{l.toUpperCase()}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {kind === 'team_looking_for_player' ? (
                <View style={styles.flex}>
                  <Text style={styles.label}>{isAr ? 'أقل عدد مباريات:' : 'Min Matches:'}</Text>
                  <TextInput
                    value={minMatches}
                    onChangeText={setMinMatches}
                    keyboardType="number-pad"
                    placeholder="1000"
                    placeholderTextColor={colors.textMuted}
                    style={styles.input}
                  />
                </View>
              ) : null}
            </View>

            {/* Note */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{isAr ? 'ملاحظات (مواعيد اللعب / طريقة التواصل):' : 'Note (schedule / contact):'}</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                multiline
                maxLength={LFG_LIMITS.maxNoteLength}
                placeholder={isAr ? 'مثال: بلعب يومياً الساعة 9 مساءً بتوقيت القاهرة...' : 'e.g. Playing daily 9PM Cairo time...'}
                placeholderTextColor={colors.textMuted}
                style={[styles.input, styles.textArea]}
              />
            </View>

            <GradientButton
              label={busy ? (isAr ? 'جاري النشر...' : 'Publishing...') : isAr ? 'انشر الإعلان (يومين وتقدر تجدده)' : 'Publish (2 days, renewable)'}
              variant="gold"
              disabled={busy}
              onPress={() => void handlePublish()}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

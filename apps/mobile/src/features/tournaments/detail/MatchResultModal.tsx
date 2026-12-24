import { Image } from 'expo-image';
import { Camera, X } from 'lucide-react-native';
import { Modal, Pressable, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { requiredWinsForBestOf } from '@/domain/tournaments/rules';
import { colors } from '@/theme';
import { styles } from './styles';
import type { TournamentDetailController } from './useTournamentDetail';

/** Report a result or open a dispute, with a screenshot. */
export function MatchResultModal({ c }: { c: TournamentDetailController }) {
  const { isAr, busy, modal, setModal, winnerSide, setWinnerSide, scoreA, setScoreA, scoreB, setScoreB, disputeReason, setDisputeReason, evidence, detail, participantById, pickEvidence, submitModal } = c;

  return (
    <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={() => setModal(null)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>
              {modal?.kind === 'report'
                ? isAr ? 'تسليم نتيجة المباراة' : 'Report Match Result'
                : isAr ? 'فتح نزاع تحكيمي' : 'Open Match Dispute'}
            </Text>
            <Pressable onPress={() => setModal(null)} hitSlop={8}>
              <X size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {modal?.kind === 'report' ? (
            <>
              <Text style={styles.smallLabel}>{isAr ? 'اختر الفائز:' : 'Select Winner:'}</Text>
              <View style={styles.dualActions}>
                <Pressable
                  onPress={() => {
                    setWinnerSide('a');
                    setScoreA(String(requiredWinsForBestOf(detail?.tournament.bestOf ?? 1)));
                  }}
                  style={[styles.teamChip, winnerSide === 'a' && styles.teamChipActive, styles.flex]}
                >
                  <Text style={styles.teamChipText} numberOfLines={1}>
                    {modal.match.participantA ? (participantById.get(modal.match.participantA)?.label ?? 'Side A') : 'Side A'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setWinnerSide('b');
                    setScoreB(String(requiredWinsForBestOf(detail?.tournament.bestOf ?? 1)));
                  }}
                  style={[styles.teamChip, winnerSide === 'b' && styles.teamChipActive, styles.flex]}
                >
                  <Text style={styles.teamChipText} numberOfLines={1}>
                    {modal.match.participantB ? (participantById.get(modal.match.participantB)?.label ?? 'Side B') : 'Side B'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.dualActions}>
                <View style={styles.flex}>
                  <Text style={styles.smallLabel}>{isAr ? 'نقاط الطرف A' : 'Score A'}</Text>
                  <TextInput
                    value={scoreA}
                    onChangeText={setScoreA}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.smallLabel}>{isAr ? 'نقاط الطرف B' : 'Score B'}</Text>
                  <TextInput
                    value={scoreB}
                    onChangeText={setScoreB}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
              </View>
            </>
          ) : (
            <View>
              <Text style={styles.smallLabel}>{isAr ? 'سبب الاعتراض:' : 'Dispute Reason:'}</Text>
              <TextInput
                value={disputeReason}
                onChangeText={setDisputeReason}
                multiline
                numberOfLines={3}
                placeholder={isAr ? 'اشرح المشكلة بوضوح للتحكيم...' : 'Explain the issue clearly for referees...'}
                placeholderTextColor={colors.textMuted}
                style={[styles.input, styles.textArea]}
              />
            </View>
          )}

          <Pressable onPress={() => void pickEvidence()} style={styles.pickBtn}>
            <Camera size={18} color={colors.goldHighlight} />
            <Text style={styles.pickBtnText}>
              {evidence
                ? isAr ? 'تغيير لقطة الإثبات' : 'Change Screenshot'
                : isAr ? 'اختيار لقطة شاشة النتيجة' : 'Pick Match Screenshot'}
            </Text>
          </Pressable>

          {evidence ? (
            <Image source={{ uri: evidence.uri }} style={styles.evidencePreview} contentFit="contain" />
          ) : null}

          <GradientButton
            label={busy ? (isAr ? 'جاري الإرسال...' : 'Submitting...') : isAr ? 'إرسال واعتماد' : 'Submit'}
            variant={modal?.kind === 'report' ? 'gold' : 'primary'}
            disabled={busy}
            onPress={() => void submitModal()}
          />
        </View>
      </View>
    </Modal>
  );
}

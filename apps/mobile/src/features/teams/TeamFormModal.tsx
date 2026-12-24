import { X } from 'lucide-react-native';
import { Modal, Pressable, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { colors } from '@/theme';
import { listStyles as styles } from './styles';
import type { MyTeamsController } from './useMyTeams';

/** Create a team, or join one with an invite code. */
export function TeamFormModal({ c }: { c: MyTeamsController }) {
  const { isAr, modal, setModal, name, setName, tag, setTag, description, setDescription, inviteCode, setInviteCode, busy, handleCreate, handleJoin } = c;

  return (
    <Modal visible={modal !== null} transparent animationType="slide" onRequestClose={() => setModal(null)}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHead}>
            <Text style={styles.modalTitle}>
              {modal === 'create'
                ? isAr ? 'إنشاء فريق تنافسي جديد' : 'Create Competitive Team'
                : isAr ? 'الانضمام لفريق بكود الدعوة' : 'Join Team via Invite Code'}
            </Text>
            <Pressable onPress={() => setModal(null)} hitSlop={8}>
              <X size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {modal === 'create' ? (
            <>
              <View>
                <Text style={styles.label}>{isAr ? 'اسم الفريق' : 'Team Name'}</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder={isAr ? 'مثال: Cairo Mythics' : 'e.g. Cairo Mythics'}
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>
              <View>
                <Text style={styles.label}>{isAr ? 'تاج الفريق (2–5 حروف إنجليزية/أرقام)' : 'Team Tag (2–5 chars)'}</Text>
                <TextInput
                  value={tag}
                  onChangeText={(v) => setTag(v.toUpperCase())}
                  maxLength={5}
                  autoCapitalize="characters"
                  placeholder="EGY"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>
              <View>
                <Text style={styles.label}>{isAr ? 'وصف قصير (اختياري)' : 'Description (optional)'}</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder={isAr ? 'فريق بطولات موبا برو...' : 'Competitive MLBB squad...'}
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[styles.input, styles.textArea]}
                />
              </View>
              <GradientButton
                label={busy ? (isAr ? 'جاري الإنشاء...' : 'Creating...') : isAr ? 'إنشاء الفريق الآن' : 'Create Team'}
                variant="gold"
                disabled={busy}
                onPress={() => void handleCreate()}
              />
            </>
          ) : (
            <>
              <View>
                <Text style={styles.label}>{isAr ? 'كود الدعوة (10 خانات)' : '10-Character Invite Code'}</Text>
                <TextInput
                  value={inviteCode}
                  onChangeText={(v) => setInviteCode(v.toUpperCase())}
                  autoCapitalize="characters"
                  placeholder="A1B2C3D4E5"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>
              <GradientButton
                label={busy ? (isAr ? 'جاري الانضمام...' : 'Joining...') : isAr ? 'انضمام للفريق' : 'Join Squad'}
                variant="gold"
                disabled={busy}
                onPress={() => void handleJoin()}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

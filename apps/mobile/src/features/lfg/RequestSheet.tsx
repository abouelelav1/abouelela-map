import { X } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { GradientButton } from '@/components/ui/GradientButton';
import { REQUEST_MESSAGE_MAX } from '@/domain/lfg/requests';
import type { LfgPostItem } from '@/domain/lfg/rules';
import { isRTL } from '@/lib/rtl';
import type { CaptainTeamChoice } from '@/services/lfg/lfgService';
import { colors } from '@/theme';

import { styles } from './styles';
import type { LfgRequestsController } from './useLfgRequests';

interface RequestSheetProps {
  r: LfgRequestsController;
  post: LfgPostItem;
  teams: readonly CaptainTeamChoice[];
  onClose: () => void;
}

/** Applying to a team, or inviting a player to one of my teams, with a few words. */
export function RequestSheet({ r, post, teams, onClose }: RequestSheetProps) {
  const { isAr, send } = r;
  const [message, setMessage] = useState('');
  const [teamId, setTeamId] = useState(teams[0]?.id ?? null);
  const applying = post.kind === 'team_looking_for_player';
  const title = applying ? (isAr ? `انضم لتيم ${post.teamName ?? ''}` : `Join ${post.teamName ?? 'the team'}`) : isAr ? `ادعي ${post.authorName} لتيمك` : `Invite ${post.authorName}`;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, styles.flex]}>{title}</Text>
              <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={isAr ? 'إغلاق' : 'Close'}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.noteText}>
              {applying
                ? isAr
                  ? 'الكابتن هيشوف اسمك ورانكك وعدد مبارياتك الموثّق وأبطالك. لو وافق هتدخل التيم على طول، وهو يشوف رقمك في اللعبة وانت تشوف رقمه.'
                  : 'The captain sees your name, rank, verified matches and heroes. If he accepts you join at once, and you both see each other’s in-game ID.'
                : isAr
                  ? 'اللاعب هيوصله إشعار. لو وافق هيدخل التيم على طول، وهتشوفوا أرقام بعض في اللعبة.'
                  : 'The player gets a notification. If he accepts he joins at once, and you both see each other’s in-game ID.'}
            </Text>
            {!applying && teams.length > 1 ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{isAr ? 'لأنهي تيم؟' : 'Which team?'}</Text>
                <View style={styles.rolesWrap}>
                  {teams.map((t) => (
                    <Pressable
                      key={t.id}
                      onPress={() => setTeamId(t.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: t.id === teamId }}
                      style={[styles.chip, t.id === teamId && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, t.id === teamId && styles.chipTextActive]}>{t.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>{isAr ? 'رسالة قصيرة (اختياري)' : 'A short message (optional)'}</Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                multiline
                maxLength={REQUEST_MESSAGE_MAX}
                accessibilityLabel={isAr ? 'رسالة قصيرة' : 'A short message'}
                placeholder={isAr ? 'مثال: بلعب روم، ومتاح كل يوم بعد 9 بالليل' : 'e.g. I play roam, free every day after 9 PM'}
                placeholderTextColor={colors.textMuted}
                style={[styles.input, styles.textArea, { textAlign: isRTL() ? 'right' : 'left' }]}
              />
            </View>
            <GradientButton
              label={send.isPending ? (isAr ? 'بيتبعت...' : 'Sending...') : applying ? (isAr ? 'ابعت الطلب' : 'Send request') : isAr ? 'ابعت الدعوة' : 'Send invite'}
              variant="gold"
              disabled={send.isPending}
              onPress={() => send.mutate({ postId: post.id, teamId: applying ? null : teamId, message }, { onSuccess: onClose })}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

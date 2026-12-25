import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import { gameAsset } from '@/assets';
import { HERO_SHADOWS } from '@/assets/heroShadows.generated';
import { useAllCounters, useAllSkills, useHeroes, useItems } from '@/db';
import {
  canRetry, isQuiz, parseQuestions, playable, practiceCounter, practiceItem, practiceShadow, practiceSkill, practiceWaits,
  type ArcadeErrorCode, type ArcadeGame, type Question, type QuizKind, type RoundResult,
} from '@/domain/arcade/rules';
import { passiveText } from '@/repositories/itemPassives';
import { useAuthSession } from '@/hooks/useAuthSession';
import { isSupabaseConfigured } from '@/lib/supabase';
import { analytics } from '@/services/analytics';
import * as api from '@/services/arcade/arcadeService';

const online = isSupabaseConfigured();
export const arcadeKeys = {
  status: (userId: string | null) => ['arcade', 'status', userId] as const,
  board: (game: ArcadeGame) => ['arcade', 'board', game] as const,
};
export const errorCode = (e: unknown): ArcadeErrorCode => (e instanceof api.ArcadeError ? e.code : 'unknown');

export function useArcadeStatus() {
  const { userId, ready } = useAuthSession();
  return useQuery({ queryKey: arcadeKeys.status(userId), queryFn: api.fetchArcadeStatus, enabled: online && ready, staleTime: 30_000, refetchOnMount: 'always' });
}
export function useArcadeBoard(game: ArcadeGame) {
  return useQuery({ queryKey: arcadeKeys.board(game), queryFn: () => api.fetchBoard(game), enabled: online, staleTime: 30_000 });
}

/** After a prize, everything that shows Coins, XP, level or owned pieces reads the server again. */
export function useRefreshRewards() {
  const qc = useQueryClient();
  return useCallback(() => {
    for (const key of [['arcade'], ['cosmetics'], ['progression']]) void qc.invalidateQueries({ queryKey: key });
  }, [qc]);
}
export function useSpin() {
  return useMutation({ mutationFn: api.spinWheel, onSuccess: () => analytics.track({ name: 'arcade_daily', kind: 'wheel' }) });
}
export function useOpenChest() {
  const refresh = useRefreshRewards();
  return useMutation({
    mutationFn: api.openChest,
    onSuccess: () => {
      analytics.track({ name: 'arcade_daily', kind: 'chest' });
      refresh();
    },
  });
}

/** Names, pictures and practice questions from the game data on the phone. */
export function useArcadeData(game: ArcadeGame) {
  const heroes = useHeroes();
  const counters = useAllCounters();
  const items = useItems();
  const skills = useAllSkills(game === 'skill');
  return useMemo(() => {
    const drawable = (heroes.data ?? []).filter((h) => HERO_SHADOWS[h.id] && gameAsset('heroes', h.id));
    const heroById = new Map(drawable.map((h) => [h.id, h]));
    // A question needs a picture and a text for what it asks about.
    const askableSkills = (skills.data ?? []).filter((s) => heroById.has(s.heroId) && s.description && gameAsset('skills', s.id));
    const askableItems = (items.data ?? []).filter((i) => passiveText(i) && gameAsset('items', i.id));
    const skillById = new Map(askableSkills.map((s) => [s.id, s]));
    const itemById = new Map(askableItems.map((i) => [i.id, i]));
    const knownOption = (kind: QuizKind, id: string) => (kind === 'item' ? itemById.has(id) : heroById.has(id));
    const knownSubject = (kind: QuizKind, id: string) => (kind === 'skill' ? skillById.has(id) : knownOption(kind, id));
    const usable = (kind: QuizKind, questions: readonly Question[]) => playable(questions, (id) => knownOption(kind, id), (id) => knownSubject(kind, id));
    return {
      ready: Boolean(heroes.data && counters.data && items.data && (game !== 'skill' || skills.data)),
      failed: heroes.isError || counters.isError || items.isError || skills.isError,
      retry: () => void Promise.all([heroes.refetch(), counters.refetch(), items.refetch(), ...(game === 'skill' ? [skills.refetch()] : [])]),
      skillById,
      itemById,
      usable,
      heroById,
      itemIds: (items.data ?? []).filter((i) => gameAsset('items', i.id)).map((i) => i.id),
      itemName: new Map((items.data ?? []).map((i) => [i.id, i.name])),
      practice: (kind: QuizKind): Question[] => {
        switch (kind) {
          case 'shadow': return practiceShadow(drawable);
          case 'counter': return usable(kind, practiceCounter(counters.data ?? []));
          case 'skill': return practiceSkill(askableSkills, drawable);
          case 'item': return practiceItem(askableItems);
        }
      },
    };
  }, [game, heroes, counters, items, skills]);
}
export type ArcadeData = ReturnType<typeof useArcadeData>;

export interface Round {
  /** Null in practice: nothing is sent and nothing is paid. */
  id: string | null;
  questions: Question[];
  waits: number[];
}
export type RoundPhase =
  | { step: 'intro' }
  | { step: 'starting' }
  | { step: 'playing'; round: Round; key: number }
  | { step: 'saving' }
  | { step: 'done'; result: RoundResult; practice: boolean }
  | { step: 'failed'; code: ArcadeErrorCode; retry: (() => void) | null };

/** One game from intro to prize. Guests, and players without a connection, play practice rounds. */
export function useRound(game: ArcadeGame, data: ArcadeData) {
  const { userId } = useAuthSession();
  const refresh = useRefreshRewards();
  const [phase, setPhase] = useState<RoundPhase>({ step: 'intro' });

  const quiz = isQuiz(game);
  const begin = (round: Round) =>
    setPhase(quiz && round.questions.length === 0 ? { step: 'failed', code: 'unavailable', retry: null } : { step: 'playing', round, key: Date.now() });
  const startPractice = () => begin({ id: null, questions: isQuiz(game) ? data.practice(game) : [], waits: practiceWaits() });
  const start = async () => {
    if (!userId || !online) return startPractice();
    setPhase({ step: 'starting' });
    try {
      const { id, payload } = await api.startRound(game);
      const waits = (payload as { waits?: unknown } | null)?.waits;
      begin({
        id,
        questions: isQuiz(game) ? data.usable(game, parseQuestions(payload)) : [],
        waits: Array.isArray(waits) && waits.length === 5 ? waits.map(Number) : practiceWaits(),
      });
    } catch (e) {
      setPhase({ step: 'failed', code: errorCode(e), retry: null });
    }
  };

  /** `local` is what a practice round shows. */
  const finish = (round: Round, answers: api.RoundAnswers, local: { score: number; timeMs: number | null }) => {
    analytics.track({ name: 'arcade_round', game, score: local.score, practice: round.id === null });
    const id = round.id;
    if (id === null) {
      setPhase({ step: 'done', practice: true, result: { ...local, coins: 0, xp: 0, bonusXp: 0 } });
      return;
    }
    const send = async () => {
      setPhase({ step: 'saving' });
      try {
        const result = await api.finishRound(id, answers);
        setPhase({ step: 'done', practice: false, result });
        refresh();
      } catch (e) {
        const code = errorCode(e);
        setPhase({ step: 'failed', code, retry: canRetry(code) ? () => void send() : null });
        // The answer may have been lost after the server saved it.
        refresh();
      }
    };
    void send();
  };
  return { phase, start: () => void start(), startPractice, finish, signedIn: Boolean(userId) };
}
export type RoundControl = ReturnType<typeof useRound>;

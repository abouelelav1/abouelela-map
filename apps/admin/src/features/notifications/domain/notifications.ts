export const NOTIFICATION_KINDS = [
  'verification_approved',
  'verification_rejected',
  'payment_approved',
  'payment_rejected',
  'tournament_bracket_ready',
  'match_resolved',
  'support_reply',
  'announcement',
  'gift',
  'account_notice',
  'tournament_reminder',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export interface LocalizedNotification {
  ar: string;
  en: string;
}

export interface NotificationPayload {
  kind: NotificationKind;
  title: LocalizedNotification;
  body: LocalizedNotification;
  route: string | null;
}

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  channelId: 'default';
  data: {
    kind: NotificationKind;
    route: string | null;
  };
}

export const EXPO_TOKEN_REGEX = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/;
export const EXPO_BATCH_SIZE = 100;
/** Players handled per call of a broadcast; small enough for row caps and id-list URLs. */
export const BROADCAST_CHUNK_SIZE = 200;

export function isValidExpoPushToken(token: string): boolean {
  return EXPO_TOKEN_REGEX.test(token.trim());
}

export function chunkArray<T>(items: readonly T[], size = EXPO_BATCH_SIZE): T[][] {
  if (size <= 0) return [items.slice()];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export function buildExpoMessages(
  tokens: readonly { token: string; locale: 'ar' | 'en' }[],
  payload: NotificationPayload,
): ExpoPushMessage[] {
  const seen = new Set<string>();
  const messages: ExpoPushMessage[] = [];
  for (const item of tokens) {
    const clean = item.token.trim();
    if (!isValidExpoPushToken(clean) || seen.has(clean)) continue;
    seen.add(clean);
    const isAr = item.locale !== 'en';
    messages.push({
      to: clean,
      title: isAr ? payload.title.ar : payload.title.en,
      body: isAr ? payload.body.ar : payload.body.en,
      sound: 'default',
      channelId: 'default',
      data: {
        kind: payload.kind,
        route: payload.route,
      },
    });
  }
  return messages;
}

export type BroadcastAudience = 'all' | 'verified' | 'self';

export function validateBroadcastInput(input: {
  audience: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  route?: string;
}):
  | {
      ok: true;
      data: {
        audience: BroadcastAudience;
        payload: NotificationPayload;
      };
    }
  | { ok: false; error: 'bad_audience' | 'bad_title' | 'bad_body' | 'bad_route' } {
  if (input.audience !== 'all' && input.audience !== 'verified' && input.audience !== 'self') {
    return { ok: false, error: 'bad_audience' };
  }
  const titleAr = input.titleAr.trim();
  const titleEn = input.titleEn.trim();
  if (titleAr.length < 3 || titleAr.length > 100 || titleEn.length < 3 || titleEn.length > 100) {
    return { ok: false, error: 'bad_title' };
  }
  const bodyAr = input.bodyAr.trim();
  const bodyEn = input.bodyEn.trim();
  if (bodyAr.length < 5 || bodyAr.length > 400 || bodyEn.length < 5 || bodyEn.length > 400) {
    return { ok: false, error: 'bad_body' };
  }
  const rawRoute = (input.route ?? '').trim();
  if (rawRoute && !/^\/[a-zA-Z0-9/_-]{1,120}$/.test(rawRoute)) {
    return { ok: false, error: 'bad_route' };
  }
  return {
    ok: true,
    data: {
      audience: input.audience,
      payload: {
        kind: 'announcement',
        title: { ar: titleAr, en: titleEn },
        body: { ar: bodyAr, en: bodyEn },
        route: rawRoute || null,
      },
    },
  };
}

export function verificationApprovedPayload(): NotificationPayload {
  return {
    kind: 'verification_approved',
    title: { ar: 'تم توثيق حسابك الموسمي ✓', en: 'Seasonal Verification Approved ✓' },
    body: {
      ar: 'مبروك! حسابك موثّق لمدة 90 يوم. يمكنك الآن التسجيل في البطولات الرسمية وتكوين الفرق.',
      en: 'Congrats! Your account is verified for 90 days. You can now join tournaments and teams.',
    },
    route: '/account/verify',
  };
}

export function verificationRejectedPayload(reason: string): NotificationPayload {
  return {
    kind: 'verification_rejected',
    title: { ar: 'تحديث بخصوص طلب التوثيق', en: 'Verification Request Update' },
    body: {
      ar: `لم يتم قبول الطلب: ${reason}. راجع الملاحظة وأعد الإرسال.`,
      en: `Your request was not approved: ${reason}. Please review and resubmit.`,
    },
    route: '/account/verify',
  };
}

export function tournamentBracketReadyPayload(tournamentId: string, titleAr: string, titleEn: string): NotificationPayload {
  return {
    kind: 'tournament_bracket_ready',
    title: { ar: 'جدول البطولة جاهز الآن!', en: 'Tournament Bracket is Live!' },
    body: {
      ar: `تم توليد جدول المواجهات لبطولة ${titleAr}. ادخل الآن لمعرفة خصمك.`,
      en: `The bracket for ${titleEn} is live. Open now to see your opponent.`,
    },
    route: `/tournaments/${tournamentId}`,
  };
}

export function matchResolvedPayload(tournamentId: string, scoreA: number, scoreB: number): NotificationPayload {
  return {
    kind: 'match_resolved',
    title: { ar: 'تم اعتماد نتيجة مباراتك', en: 'Match Result Finalized' },
    body: {
      ar: `اعتمد طاقم التحكيم النتيجة النهائية (${scoreA} - ${scoreB}). راجع جدول البطولة.`,
      en: `Referees finalized your match result (${scoreA} - ${scoreB}). Check the bracket.`,
    },
    route: tournamentId ? `/tournaments/${tournamentId}` : '/tournaments',
  };
}

export function tournamentRewardPayload(tournamentId: string, titleAr: string, titleEn: string, r: { place: number; coins: number; xp: number }): NotificationPayload {
  const parts = (coins: string) => [r.coins ? `${r.coins} ${coins}` : '', r.xp ? `${r.xp} XP` : ''].filter(Boolean).join(' + ');
  return {
    kind: 'gift',
    title: { ar: 'جايزة البطولة وصلت!', en: 'Tournament reward received!' },
    body: {
      ar: `مبروك المركز ${r.place} في ${titleAr}. اتضاف لحسابك: ${parts('كوينز')}.`,
      en: `Congrats on place ${r.place} in ${titleEn}. Added to your account: ${parts('Coins')}.`,
    },
    route: `/tournaments/${tournamentId}`,
  };
}

export function supportReplyPayload(ticketId: string, subject: string): NotificationPayload {
  return {
    kind: 'support_reply',
    title: { ar: 'رد جديد من فريق دعم MOBA PRO', en: 'New Reply from MOBA PRO Support' },
    body: {
      ar: `تم الرد على تذكرتك: ${subject}`,
      en: `Staff replied to your ticket: ${subject}`,
    },
    route: `/support/${ticketId}`,
  };
}

export function paymentApprovedPayload(amountEgp: number): NotificationPayload {
  return {
    kind: 'payment_approved',
    title: { ar: 'تم تفعيل مشترياتك ✓', en: 'Purchase activated ✓' },
    body: {
      ar: `Google Play أكد عملية الشراء (${amountEgp} جنيه) والعنصر بقى على حسابك.`,
      en: `Google Play confirmed your ${amountEgp} EGP purchase and the item is now on your account.`,
    },
    route: '/cosmetics',
  };
}

export function paymentRejectedPayload(reason: string): NotificationPayload {
  return {
    kind: 'payment_rejected',
    title: { ar: 'عملية شراء لم تكتمل', en: 'Purchase not completed' },
    body: {
      ar: `Google Play مأكدش عملية الشراء: ${reason}. لو اتخصم منك مبلغ، Google بيرجعه تلقائي.`,
      en: `Google Play did not confirm the purchase: ${reason}. If you were charged, Google refunds it automatically.`,
    },
    route: '/cosmetics',
  };
}

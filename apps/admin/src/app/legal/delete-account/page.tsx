import type { Metadata } from 'next';

import { DeleteAccountForm } from '@/features/legal/DeleteAccountForm';
import { LegalShell } from '@/features/legal/LegalShell';
import { readSupabaseConfig } from '@/lib/env';
import { parseLocale } from '@/lib/i18n';

export const metadata: Metadata = { title: 'Delete account' };

const COPY = {
  ar: {
    title: 'مسح حساب MOBA PRO',
    points: [
      'من التطبيق: البروفايل ← الإعدادات ← الحساب والخصوصية ← مسح الحساب. أو من هنا من غير التطبيق.',
      'بيتمسح نهائي: البروفايل والصورة، حساب اللعبة ولقطات التوثيق، صور إثبات الماتشات، الكوينز والـ XP والكوزمتكس، الإنجازات، المتابعات، البيلدات والإعلانات.',
      'بيفضل: نسخ احتياطية لحد 7 أيام، إحصائيات من غير ربط بيك لحد 180 يوم، وسجل قرارات المشرفين.',
      'لازم الأول تنسحب من أي بطولة شغالة، وتنقل كابتنية فريقك لو فيه لاعبين.',
    ],
    unavailable: 'المسح من الموقع مش متاح دلوقتي. استخدم التطبيق.',
  },
  en: {
    title: 'Delete your MOBA PRO account',
    points: [
      'In the app: Profile → Settings → Account & privacy → Delete account. Or here, without the app.',
      'Deleted for good: profile and photo, game account and verification screenshots, match proof images, Coins, XP and cosmetics, achievements, follows, builds and posts.',
      'Kept: backups for up to 7 days, statistics with no link to you for up to 180 days, and the log of moderator decisions.',
      'First withdraw from any running tournament, and hand over your team if it has members.',
    ],
    unavailable: 'Web deletion is not available right now. Please use the app.',
  },
} as const;

export default async function DeleteAccountPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const locale = parseLocale((await searchParams).lang);
  const env = readSupabaseConfig();
  const t = COPY[locale];
  return (
    <LegalShell locale={locale} path="delete-account" title={t.title}>
      <ul className="list-disc space-y-1.5 ps-5 leading-7 text-muted">
        {t.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {env.ok ? <DeleteAccountForm locale={locale} url={env.config.url} anonKey={env.config.anonKey} /> : <p className="text-sm text-muted">{t.unavailable}</p>}
    </LegalShell>
  );
}

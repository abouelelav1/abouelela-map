import { payRewardsAction, saveRewardsAction, saveSponsorAction } from './actions';
import { REWARD_MAX, REWARD_PLACES } from './domain/rewards';
import type { TournamentRow } from './repository';

const INPUT = 'w-full rounded-xl border border-line bg-surface-deep px-3 py-2 text-xs text-ink';

/** Rewards, sponsor and payment of one tournament. Rewards are for super admins. */
export function RewardsPanel({ t, isAr, canPay }: { t: TournamentRow; isAr: boolean; canPay: boolean }) {
  const paid = t.rewards_paid_at !== null;
  const reward = (place: number) => t.tournament_rewards.find((r) => r.place === place);
  const places = isAr ? ['', 'الأول', 'التاني', 'نص النهائي'] : ['', '1st', '2nd', 'Semi-final'];
  return (
    <details className="mt-4 text-xs">
      <summary className="cursor-pointer font-bold text-violet-300">
        {isAr ? 'الجوايز والراعي' : 'Rewards & sponsor'}
        {paid ? (isAr ? ' • اتوزعت' : ' • paid') : ''}
      </summary>
      {canPay || t.tournament_rewards.length ? (
        <form action={saveRewardsAction} className="mt-3 space-y-2">
          <input type="hidden" name="id" value={t.id} />
          <p className="text-muted">{isAr ? 'لكل لاعب في التشكيلة، مش للفريق كله.' : 'For each player in the roster, not per team.'}</p>
          {REWARD_PLACES.map((place) => (
            <div key={place} className="grid grid-cols-3 items-center gap-2">
              <span className="text-ink">{places[place]}</span>
              <input name={`coins_${place}`} type="number" min={0} max={REWARD_MAX.coins} disabled={paid || !canPay} defaultValue={reward(place)?.coins || ''} placeholder="Coins" aria-label={`Coins ${place}`} className={INPUT} />
              <input name={`xp_${place}`} type="number" min={0} max={REWARD_MAX.xp} disabled={paid || !canPay} defaultValue={reward(place)?.xp || ''} placeholder="XP" aria-label={`XP ${place}`} className={INPUT} />
            </div>
          ))}
          {paid || !canPay ? null : <button type="submit" className="btn-esports text-xs">{isAr ? 'حفظ الجوايز' : 'Save rewards'}</button>}
        </form>
      ) : null}

      {canPay && !paid && t.status === 'completed' && t.tournament_rewards.length ? (
        <form action={payRewardsAction} className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-gold/40 p-3">
          <input type="hidden" name="id" value={t.id} />
          <label className="flex items-center gap-2 text-ink">
            <input type="checkbox" name="confirm" required />
            {isAr ? 'راجعت النتيجة النهائية. التوزيع مرة واحدة ومبيترجعش.' : 'I checked the final result. This pays once and cannot be undone.'}
          </label>
          <button type="submit" className="btn-gold text-xs">{isAr ? 'وزّع الجوايز' : 'Pay rewards'}</button>
        </form>
      ) : null}

      <form action={saveSponsorAction} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <input type="hidden" name="id" value={t.id} />
        <input name="sponsor_name" maxLength={60} defaultValue={t.sponsor_name ?? ''} placeholder={isAr ? 'اسم الراعي' : 'Sponsor name'} className={INPUT} />
        <input name="sponsor_logo_url" type="url" defaultValue={t.sponsor_logo_url ?? ''} placeholder={isAr ? 'لينك اللوجو https' : 'Logo URL (https)'} className={`ltr-term ${INPUT}`} />
        <input name="sponsor_url" type="url" defaultValue={t.sponsor_url ?? ''} placeholder={isAr ? 'لينك الراعي https' : 'Sponsor URL (https)'} className={`ltr-term ${INPUT}`} />
        <button type="submit" className="btn-esports text-xs sm:col-span-3">{isAr ? 'حفظ الراعي (فضّي الاسم لحذفه)' : 'Save sponsor (empty name removes it)'}</button>
      </form>
    </details>
  );
}

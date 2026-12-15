/** Skeleton for the heroes list: header, filter bar and rows. */
export default function HeroesLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <div className="h-8 w-56 animate-pulse rounded bg-surface" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-surface" />
        </div>
        <div className="h-11 w-32 animate-pulse rounded-xl bg-surface" />
      </div>
      <div className="h-28 animate-pulse rounded-2xl border border-line bg-surface/60" />
      <div className="flex flex-col divide-y divide-line/70 overflow-hidden rounded-2xl border border-line">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3">
            <div className="size-10 animate-pulse rounded-xl bg-surface" />
            <div className="flex-1 space-y-1.5">
              <div className="h-4 w-40 animate-pulse rounded bg-surface" />
              <div className="h-3 w-24 animate-pulse rounded bg-surface/70" />
            </div>
            <div className="h-5 w-24 animate-pulse rounded bg-surface" />
            <div className="h-5 w-16 animate-pulse rounded-full bg-surface" />
          </div>
        ))}
      </div>
    </div>
  );
}

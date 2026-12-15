/** Skeleton for a hero tab while its data loads (the header comes from the layout). */
export default function HeroTabLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface/40 p-6">
          <div className="h-5 w-40 animate-pulse rounded bg-surface" />
          <div className="grid gap-3 md:grid-cols-2">
            <div className="h-11 animate-pulse rounded-xl bg-surface" />
            <div className="h-11 animate-pulse rounded-xl bg-surface" />
          </div>
          <div className="h-24 animate-pulse rounded-xl bg-surface/70" />
        </div>
      ))}
    </div>
  );
}

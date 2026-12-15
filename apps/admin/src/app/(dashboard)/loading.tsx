/** Skeleton matching the overview grid while server data loads. */
export default function Loading() {
  const block = 'animate-pulse rounded-2xl border border-line bg-surface/60';
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div className="space-y-2">
        <div className="h-4 w-28 animate-pulse rounded bg-surface" />
        <div className="h-8 w-52 animate-pulse rounded bg-surface" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className={`${block} h-56`} />
        <div className={`${block} h-56 lg:col-span-2`} />
      </div>
      <div className={`${block} h-36`} />
    </div>
  );
}

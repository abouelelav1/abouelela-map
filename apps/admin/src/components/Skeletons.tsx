/** One light placeholder for every list page: title, numbers, then rows or cards. */
export function PageSkeleton({ stats = 0, cards = 0, rows = 0 }: { stats?: number; cards?: number; rows?: number }) {
  const list = (n: number) => Array.from({ length: n }, (_, i) => i);
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="space-y-2">
        <div className="skeleton h-7 w-44" />
        <div className="skeleton h-4 w-80 max-w-full" />
      </div>
      {stats ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{list(stats).map((i) => <div key={i} className="skeleton h-24" />)}</div> : null}
      {cards || rows ? <div className="skeleton h-11" /> : null}
      {cards ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{list(cards).map((i) => <div key={i} className="skeleton h-52" />)}</div> : null}
      {rows ? <div className="space-y-3">{list(rows).map((i) => <div key={i} className="skeleton h-20" />)}</div> : null}
    </div>
  );
}

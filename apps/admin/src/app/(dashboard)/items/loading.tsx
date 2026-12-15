export default function ItemsLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="h-8 w-44 rounded-lg bg-surface" />
          <div className="h-4 w-80 rounded-lg bg-surface/70" />
        </div>
        <div className="h-11 w-32 rounded-xl bg-surface" />
      </div>
      <div className="h-24 rounded-2xl border border-line bg-surface/40" />
      <div className="h-72 rounded-2xl border border-line bg-surface/40" />
    </div>
  );
}

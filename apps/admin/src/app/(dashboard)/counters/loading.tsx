export default function CountersLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="h-8 w-44 rounded-lg bg-surface" />
        <div className="h-4 w-80 rounded-lg bg-surface/70" />
      </div>
      <div className="h-64 rounded-2xl border border-line bg-surface/40" />
      <div className="h-20 rounded-2xl border border-line bg-surface/40" />
      <div className="h-48 rounded-2xl border border-line bg-surface/40" />
    </div>
  );
}

export default function SupportLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="card-plain h-20 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
      </div>
      <div className="card-plain h-80 w-full" />
    </div>
  );
}

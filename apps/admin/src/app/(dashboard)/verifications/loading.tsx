export default function SectionLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="card-plain h-16 w-full" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
        <div className="card-plain h-24" />
      </div>
      <div className="card-plain h-72 w-full" />
    </div>
  );
}
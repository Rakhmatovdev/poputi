export default function RouteLegs({ start, end }: { start: string; end: string }) {
  return (
    <div className="relative grid min-w-0 gap-3 pl-5">
      <span aria-hidden="true" className="absolute bottom-3 left-[5px] top-3 w-px bg-[var(--border)]" />
      {[start, end].map((address, index) => (
        <div key={index} className="relative min-w-0">
          <span aria-hidden="true" className={`absolute -left-5 top-1.5 size-3 rounded-full border-2 border-[var(--surface-1)] ${index ? 'bg-[var(--accent)]' : 'bg-[var(--success)]'}`} />
          <p className="break-words text-sm font-semibold text-[var(--text-primary)]">{address}</p>
        </div>
      ))}
    </div>
  );
}

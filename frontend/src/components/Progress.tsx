const STEPS = ['Agreed', 'Paid in', 'Delivered', 'Released'];

// How many steps are complete at each status
const DONE: Record<string, number> = {
  pending: 0, accepted: 1, funded: 2, delivered: 3, release_due: 4, released: 4,
};

/** Where a deal is on the way from agreement to release. */
export default function Progress({ status }: { status: string }) {
  if (!(status in DONE)) return null;
  const done = DONE[status];

  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Deal progress">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === done ? 'step' : undefined}>
          <div className={`h-1.5 rounded-full transition-colors duration-700 ${i < done ? 'bg-brand' : 'bg-line'}`} />
          <span className={`text-xs ${i < done ? 'font-semibold text-ink' : 'text-slate-400'}`}>{step}</span>
        </li>
      ))}
    </ol>
  );
}

const STEPS = ['Agreed', 'Paid in', 'Delivered', 'Released'];

// How many steps are complete at each status
const DONE: Record<string, number> = {
  pending: 0, accepted: 1, funded: 2, delivered: 3, release_due: 4, released: 4,
};

/** Where a deal is on the way from agreement to release. `compact` hides the step names. */
export default function Progress({ status, compact = false }: { status: string; compact?: boolean }) {
  if (!(status in DONE)) return null;
  const done = DONE[status];

  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Deal progress">
      {STEPS.map((step, i) => (
        <li key={step} aria-current={i === done ? 'step' : undefined}>
          <div className={`h-1.5 rounded-full transition-colors duration-700 ${
            i < done ? (done === 4 ? 'bg-emerald-500' : 'bg-accent') : 'bg-line'}`} />
          {compact ? <span className="sr-only">{step}</span> : (
            <span className={`mt-1 block text-xs ${i < done ? 'font-semibold text-ink' : 'text-slate-400'}`}>{step}</span>
          )}
        </li>
      ))}
    </ol>
  );
}

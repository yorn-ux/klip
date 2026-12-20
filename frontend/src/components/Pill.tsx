const TONES = {
  quiet: 'bg-slate-100 text-slate-600',
  dark: 'bg-slate-900 text-white',
  rose: 'bg-rose-50 text-rose-700',
  green: 'bg-emerald-50 text-emerald-700',
} as const;

/** A small coloured label. Rose means "needs attention", green means "done". */
export default function Pill({ tone = 'quiet', children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${TONES[tone]}`}>{children}</span>;
}

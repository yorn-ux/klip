import { STATUS_LABELS } from '@/lib/api';

// Quiet by default; rose only where something is wrong, green only when money reached the seller
const TONE: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-600',
  accepted: 'bg-slate-100 text-slate-600',
  funded: 'bg-slate-900 text-white',
  delivered: 'bg-slate-900 text-white',
  release_due: 'bg-slate-900 text-white',
  refund_due: 'bg-slate-900 text-white',
  disputed: 'bg-rose-50 text-rose-700',
  released: 'bg-emerald-50 text-emerald-700',
  refunded: 'bg-slate-100 text-slate-600',
  cancelled: 'bg-slate-100 text-slate-500',
};

/** The deal's status as a small coloured label. */
export default function StatusPill({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${TONE[status] || TONE.pending}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

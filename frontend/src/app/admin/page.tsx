'use client';

import Link from 'next/link';
import { money, STATUS_LABELS } from '@/lib/api';
import { card, Notice } from '@/lib/ui';
import { useData } from '@/lib/useData';

interface Overview {
  users: number;
  deals: number;
  held: number;
  fees_earned: number;
  statuses: Record<string, number>;
  extra_payments: number;
  system: Record<string, boolean>;
}

export default function AdminOverview() {
  const { data, error } = useData<Overview>('/admin/overview');
  if (!data) return <Notice error={error} />;

  const waiting = ['disputed', 'release_due', 'refund_due'].reduce((n, s) => n + (data.statuses[s] || 0), 0)
    + data.extra_payments;
  const most = Math.max(1, ...Object.values(data.statuses));

  return (
    <>
      <div className="rounded-2xl bg-ink p-6 text-white">
        <p className="text-white/60">Money you are holding</p>
        <p className="font-display text-5xl font-bold text-accent">{money(data.held)}</p>
        <Link href="/admin/queue" className="mt-4 inline-block rounded-full bg-accent px-5 py-2 font-bold">
          {waiting} waiting for you
        </Link>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {[['Users', data.users], ['Deals', data.deals], ['Fees earned', money(data.fees_earned)]].map(
          ([label, value]) => (
            <div key={label} className={card}>
              <dt className="text-sm text-slate-500">{label}</dt>
              <dd className="font-display text-2xl font-bold">{value}</dd>
            </div>
          ),
        )}
      </dl>

      <section className={card}>
        <h2 className="mb-3 text-lg font-bold">Deals by status</h2>
        {data.deals === 0 && <p className="text-slate-500">No deals yet.</p>}
        {Object.entries(data.statuses).map(([status, count]) => (
          <div key={status} className="mb-2">
            <div className="flex justify-between text-sm">
              <span>{STATUS_LABELS[status]}</span><span className="font-semibold">{count}</span>
            </div>
            <div className="h-2 rounded-full bg-line">
              <div className="h-2 rounded-full bg-accent" style={{ width: `${(count / most) * 100}%` }} />
            </div>
          </div>
        ))}
      </section>

      <section className={card}>
        <h2 className="mb-3 text-lg font-bold">System</h2>
        {Object.entries(data.system).map(([name, on]) => (
          <p key={name} className="flex justify-between border-b border-line py-2 text-sm last:border-0">
            <span>{name}</span>
            <span className={on ? 'font-semibold' : 'font-semibold text-accent'}>{on ? 'Yes' : 'No'}</span>
          </p>
        ))}
      </section>
    </>
  );
}

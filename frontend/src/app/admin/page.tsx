'use client';

import Link from 'next/link';
import { Check, X } from 'lucide-react';
import { money } from '@/lib/api';
import StatusPill from '@/components/StatusPill';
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
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 to-slate-700 p-6 text-white shadow-lg">
        <p className="text-sm text-slate-300">Money you are holding</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight">{money(data.held)}</p>
        <Link href="/admin/queue"
          className={`mt-5 inline-block rounded-xl px-5 py-2.5 font-semibold transition active:scale-[0.98] ${
            waiting > 0 ? 'bg-accent text-white' : 'bg-white/10 text-slate-200'}`}>
          {waiting} waiting for you
        </Link>
      </section>

      <dl className="grid grid-cols-3 gap-3">
        {[['Users', data.users], ['Deals', data.deals], ['Fees earned', money(data.fees_earned)]].map(
          ([label, value]) => (
            <div key={label} className={`${card} p-4`}>
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-1 text-xl font-semibold">{value}</dd>
            </div>
          ),
        )}
      </dl>

      <section className={card}>
        <h2 className="mb-3 text-lg font-bold">Deals by status</h2>
        {data.deals === 0 && <p className="text-slate-500">No deals yet.</p>}
        <div className="space-y-4">
          {Object.entries(data.statuses).map(([status, count]) => (
            <div key={status}>
              <div className="mb-1.5 flex items-center justify-between">
                <StatusPill status={status} />
                <span className="font-semibold">{count}</span>
              </div>
              <div className="h-1.5 rounded-full bg-line">
                <div className="h-1.5 rounded-full bg-accent" style={{ width: `${(count / most) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="mb-1 text-lg font-bold">System</h2>
        <ul className="divide-y divide-slate-100">
          {Object.entries(data.system).map(([name, on]) => (
            <li key={name} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span>{name}</span>
              <span className={`flex shrink-0 items-center gap-1 font-semibold ${on ? 'text-emerald-700' : 'text-rose-700'}`}>
                {on ? <Check size={16} /> : <X size={16} />}
                {on ? 'Yes' : 'No'}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

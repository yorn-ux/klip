'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api, Deal, money, STATUS_LABELS } from '@/lib/api';
import StatusPill from '@/components/StatusPill';
import { card, input, Notice, secondary, useAction } from '@/lib/ui';
import { useData } from '@/lib/useData';

export default function AdminDeals() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data: deals, error, reload } = useData<Deal[]>(
    `/admin/all-deals?${new URLSearchParams({ q, status })}`,
  );
  const action = useAction();

  return (
    <>
      <h1 className="text-2xl font-bold">All deals</h1>
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={input} placeholder="Search title or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={input} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Every status</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <Notice error={error || action.error} />
      {deals?.length === 0 && <div className={`${card} py-8 text-center text-slate-500`}>No deals match.</div>}
      {deals?.map((deal) => (
        <div key={deal.id} className={`${card} space-y-3`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1.5">
              <StatusPill status={deal.status} />
              <Link href={`/deals/${deal.id}`} className="block font-semibold">#{deal.id} {deal.title}</Link>
            </div>
            <span className="whitespace-nowrap font-semibold">{money(deal.amount)}</span>
          </div>
          <dl className="space-y-1 text-sm">
            <div className="flex gap-2"><dt className="w-12 shrink-0 text-slate-500">Buyer</dt><dd className="break-all">{deal.buyer_email}</dd></div>
            <div className="flex gap-2"><dt className="w-12 shrink-0 text-slate-500">Seller</dt><dd className="break-all">{deal.seller_email}</dd></div>
          </dl>
          {(deal.status === 'pending' || deal.status === 'accepted') && (
            <button className={`${secondary} w-full`} disabled={action.busy}
              onClick={() => window.confirm(`Cancel deal #${deal.id}?`) && action.run(async () => {
                await api(`/admin/deals/${deal.id}/cancel`, {});
                reload();
              })}>
              Cancel deal
            </button>
          )}
        </div>
      ))}
    </>
  );
}

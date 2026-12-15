'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api, Deal, money, STATUS_LABELS } from '@/lib/api';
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
      <input className={input} placeholder="Search title or email" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className={input} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
        <option value="">Every status</option>
        {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <Notice error={error || action.error} />
      {deals?.length === 0 && <p className="text-slate-600">No deals match.</p>}
      {deals?.map((deal) => (
        <div key={deal.id} className={`${card} space-y-1`}>
          <div className="flex justify-between gap-3">
            <Link href={`/deals/${deal.id}`} className="font-semibold underline">#{deal.id} {deal.title}</Link>
            <span className="whitespace-nowrap font-bold">{money(deal.amount)}</span>
          </div>
          <p className="text-sm font-semibold text-accent">{STATUS_LABELS[deal.status]}</p>
          <p className="break-all text-sm text-slate-600">Buyer: {deal.buyer_email}</p>
          <p className="break-all text-sm text-slate-600">Seller: {deal.seller_email}</p>
          {(deal.status === 'pending' || deal.status === 'accepted') && (
            <button className={secondary} disabled={action.busy}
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

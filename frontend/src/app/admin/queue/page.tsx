'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { api, Deal, money } from '@/lib/api';
import StatusPill from '@/components/StatusPill';
import { button, card, input, Notice, secondary, useAction } from '@/lib/ui';
import { useData } from '@/lib/useData';

function Task({ deal, reload }: { deal: Deal; reload: () => void }) {
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  const toSeller = deal.status === 'release_due';

  const send = (path: string, body: unknown) =>
    run(async () => {
      await api(`/admin/deals/${deal.id}/${path}`, body);
      reload();
    });

  return (
    <div className={`${card} space-y-3 border-l-4 border-l-accent`}>
      <div className="space-y-1.5">
        <StatusPill status={deal.status} />
        <div className="flex items-start justify-between gap-3">
          <Link href={`/deals/${deal.id}`} className="font-semibold">#{deal.id} {deal.title}</Link>
          <span className="whitespace-nowrap font-semibold">{money(deal.amount)}</span>
        </div>
        <p className="break-all text-sm text-slate-500">{deal.buyer_email} → {deal.seller_email}</p>
      </div>

      {deal.extra_payments?.map((number, i) => (
        <p key={i} className="text-sm font-medium text-rose-700">
          Paid twice: send {money(deal.amount)} back to {number}.
        </p>
      ))}

      {deal.status === 'disputed' && (
        <>
          <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{deal.dispute_reason}</p>
          <textarea className={input} rows={2} placeholder="Your decision and why (both sides see this)"
            value={text} onChange={(e) => setText(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <button className={button} disabled={busy || text.trim().length < 5}
              onClick={() => window.confirm('Pay the seller?') && send('resolve', { outcome: 'release', note: text })}>
              Pay seller
            </button>
            <button className={secondary} disabled={busy || text.trim().length < 5}
              onClick={() => window.confirm('Refund the buyer?') && send('resolve', { outcome: 'refund', note: text })}>
              Refund buyer
            </button>
          </div>
        </>
      )}

      {(toSeller || deal.status === 'refund_due') && deal.payouts_on && (!deal.payout || deal.payout.status === 'failed') && (
        <>
          {deal.payout?.status === 'failed' && (
            <p className="text-sm font-medium text-accent">Safaricom refused it: {deal.payout.detail}</p>
          )}
          <button className={button} disabled={busy}
            onClick={() => window.confirm(`Send ${money(toSeller ? deal.seller_gets : deal.amount)} by M-Pesa now?`) &&
              send(deal.payout ? 'retry-payout' : 'send-payout', {})}>
            {deal.payout ? 'Try again' : 'Send through M-Pesa'}
          </button>
        </>
      )}
      {deal.payout && ['sending', 'sent'].includes(deal.payout.status) && (
        <p className="text-sm">The payout of {money(deal.payout.amount)} is on its way. Safaricom will confirm it here.</p>
      )}
      {deal.payout?.status === 'unknown' && (
        <>
          <p className="text-sm font-medium text-accent">{deal.payout.detail}</p>
          <p className="text-sm">Look in your M-Pesa statement. If the money left, enter the code below. If it did not, try again.</p>
          <button className={secondary} disabled={busy}
            onClick={() => window.confirm('Only do this if the money did NOT leave your M-Pesa account.') && send('retry-payout', {})}>
            It did not leave: try again
          </button>
        </>
      )}
      {(toSeller || deal.status === 'refund_due') && (!deal.payout || ['failed', 'unknown'].includes(deal.payout.status) || deal.payout.status === 'sent') && (
        <>
          <p className="text-sm">
            Send <strong>{money(toSeller ? deal.seller_gets : deal.amount)}</strong> by M-Pesa to{' '}
            <strong>{toSeller ? deal.seller_phone : deal.buyer_phone}</strong>, then enter the confirmation code.
          </p>
          <input className={input} placeholder="M-Pesa confirmation code" value={text}
            onChange={(e) => setText(e.target.value)} />
          <button className={button} disabled={busy || text.trim().length < 8}
            onClick={() => send('paid-out', { reference: text })}>
            Mark as sent
          </button>
        </>
      )}
      <Notice error={error} />
    </div>
  );
}

export default function Queue() {
  const { data: deals, error, reload } = useData<Deal[]>('/admin/deals');

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Waiting for you</h1>
        {deals && deals.length > 0 && <p className="mt-0.5 text-sm text-slate-500">{deals.length} to deal with, oldest first</p>}
      </div>
      <Notice error={error} />
      {deals?.length === 0 && (
        <div className={`${card} flex flex-col items-center gap-2 py-10 text-center`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Check size={22} /></span>
          <p className="font-semibold">Nothing to do.</p>
          <p className="text-sm text-slate-500">Disputes and payouts that need you will appear here.</p>
        </div>
      )}
      {deals?.map((deal) => <Task key={deal.id} deal={deal} reload={reload} />)}
    </>
  );
}

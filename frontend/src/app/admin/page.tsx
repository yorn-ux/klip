'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, Deal, money, STATUS_LABELS } from '@/lib/api';
import { button, card, input, Notice, page, secondary, useAction, useUser } from '@/lib/ui';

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
    <div className={`${card} space-y-3`}>
      <div>
        <p className="text-sm font-semibold text-amber-700">{STATUS_LABELS[deal.status]}</p>
        <Link href={`/deals/${deal.id}`} className="font-semibold underline">#{deal.id} {deal.title}</Link>
        <p className="text-sm text-slate-600">{money(deal.amount)} · {deal.buyer_email} → {deal.seller_email}</p>
      </div>

      {deal.extra_payments?.map((number, i) => (
        <p key={i} className="text-sm font-medium text-rose-700">
          Paid twice: send {money(deal.amount)} back to {number}.
        </p>
      ))}

      {deal.status === 'disputed' && (
        <>
          <p className="text-sm">{deal.dispute_reason}</p>
          <textarea className={input} rows={2} placeholder="Your decision and why (both sides see this)"
            value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex gap-2">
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

      {(toSeller || deal.status === 'refund_due') && (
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

export default function Admin() {
  const { user, error: userError } = useUser();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    api<Deal[]>('/admin/deals').then(setDeals).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (user) reload();
  }, [user, reload]);

  if (!user) return <div className={page}><Notice error={userError} /></div>;

  const count = (status: string) => deals?.filter((d) => d.status === status).length ?? 0;

  return (
    <div className={`${page} space-y-4`}>
      <h1 className="text-3xl font-bold text-ink">Waiting for you</h1>
      <dl className="grid grid-cols-3 gap-3">
        {[['Disputes', count('disputed')], ['To pay', count('release_due')], ['To refund', count('refund_due')]].map(
          ([label, value]) => (
            <div key={label} className={card}>
              <dt className="text-sm text-slate-500">{label}</dt>
              <dd className="font-display text-3xl font-bold">{value}</dd>
            </div>
          ),
        )}
      </dl>
      <Notice error={error} />
      {deals?.length === 0 && <p className="text-slate-600">Nothing to do.</p>}
      {deals?.map((deal) => <Task key={deal.id} deal={deal} reload={reload} />)}
    </div>
  );
}

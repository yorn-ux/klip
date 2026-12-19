'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, Deal, money, STATUS_LABELS } from '@/lib/api';
import Link from 'next/link';
import Evidence from '@/components/Evidence';
import Progress from '@/components/Progress';
import { button, card, input, Notice, page, secondary, useAction, useUser } from '@/lib/ui';

export default function DealPage() {
  const { id } = useParams<{ id: string }>();
  const { user, error: userError } = useUser();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [loadError, setLoadError] = useState('');
  const [phone, setPhone] = useState('');
  const [text, setText] = useState('');
  const { busy, error, message, run } = useAction();

  const load = useCallback(
    () => api<Deal>(`/deals/${id}`).then(setDeal).catch((e) => setLoadError(e.message)),
    [id],
  );

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (!user) return <div className={page}><Notice error={userError} /></div>;
  if (!deal) return <div className={page}><Notice error={loadError} /></div>;

  const { my_role: role, status } = deal;
  const act = (action: string, body: unknown = {}) =>
    run(async () => {
      try {
        const result = await api<Deal & { message?: string }>(`/deals/${id}/${action}`, body);
        setText('');
        if (result.message) return result.message;
        setDeal(result);
      } catch (err) {
        await load();
        throw err;
      }
    });

  const needsAccept = status === 'pending' && !deal.created_by_me && role !== 'admin';
  const canDispute = (status === 'funded' || status === 'delivered') && role !== 'admin';

  return (
    <div className={`${page} space-y-4`}>
      <Link href="/deals" className="text-sm underline">Back to my deals</Link>
      <div className={`${card} space-y-4`}>
        <p className="inline-block rounded-xl bg-accent/25 px-3 py-1 text-sm font-semibold">{STATUS_LABELS[status]}</p>
        <h1 className="text-2xl font-bold text-ink">{deal.title}</h1>
        <p className="font-display text-3xl font-bold">{money(deal.amount)}</p>
        <Progress status={status} />
        <p className="whitespace-pre-wrap">{deal.terms}</p>
        <dl className="grid grid-cols-2 gap-1 text-sm">
          <dt className="text-slate-500">Buyer pays</dt><dd>{money(deal.amount)}</dd>
          <dt className="text-slate-500">Klip fee</dt><dd>{money(deal.fee)}</dd>
          <dt className="text-slate-500">Seller receives</dt><dd>{money(deal.seller_gets)}</dd>
          <dt className="text-slate-500">Buyer</dt><dd className="break-all">{deal.buyer_email}</dd>
          <dt className="text-slate-500">Seller</dt><dd className="break-all">{deal.seller_email}</dd>
        </dl>
      </div>

      <div className={`${card} space-y-3 border-t-4 border-accent`}>
        <h2 className="text-lg font-bold">What happens next</h2>
        {status === 'disputed' && <p className="text-sm">The money stays held while Klip reviews both sides.</p>}
        {(status === 'release_due' || status === 'refund_due') && (
          <p className="text-sm">Our team sends this by M-Pesa. The code appears in the history once it is sent.</p>
        )}
        {status === 'delivered' && role === 'seller' && <p className="text-sm">Waiting for the buyer to check and release.</p>}
        {status === 'delivered' && deal.auto_release_at && (
          <p className="text-sm text-slate-600">
            If the buyer says nothing, the money is released to the seller on{' '}
            {new Date(deal.auto_release_at).toLocaleDateString('en-KE', { day: 'numeric', month: 'long' })}.
            The buyer can open a dispute before then.
          </p>
        )}
        {status === 'funded' && role === 'buyer' && <p className="text-sm">Your money is held. Wait for delivery.</p>}
        {['released', 'refunded', 'cancelled'].includes(status) && <p className="text-sm">This deal is finished.</p>}
        {status === 'pending' && deal.created_by_me && (
          <p className="text-sm">
            Ask {role === 'buyer' ? deal.seller_email : deal.buyer_email} to sign up with that email and accept.
          </p>
        )}

        {needsAccept && (
          <>
            {role === 'seller' && (
              <input className={input} type="tel" placeholder="Your M-Pesa number, to be paid on"
                value={phone} onChange={(e) => setPhone(e.target.value)} />
            )}
            <button className={button} disabled={busy} onClick={() => act('accept', { phone })}>
              Accept these terms
            </button>
          </>
        )}

        {status === 'accepted' && role === 'buyer' && (
          <>
            <input className={input} type="tel" placeholder="M-Pesa number to pay from"
              value={phone} onChange={(e) => setPhone(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <button className={button} disabled={busy || !phone} onClick={() => act('pay', { phone })}>
                Pay {money(deal.amount)}
              </button>
              <button className={secondary} disabled={busy} onClick={() => act('check-payment')}>
                Check payment
              </button>
            </div>
          </>
        )}
        {status === 'accepted' && role === 'seller' && (
          <p className="text-sm">Do not deliver yet. Wait until Klip is holding the money.</p>
        )}

        {status === 'funded' && role === 'seller' && (
          <button className={button} disabled={busy} onClick={() => act('deliver')}>I have delivered</button>
        )}

        {canDispute && role === 'buyer' && (
          <button className={button} disabled={busy}
            onClick={() => window.confirm(`Pay ${deal.seller_email}? This cannot be undone.`) && act('release')}>
            I got what I paid for: release the money
          </button>
        )}

        {(status === 'pending' || status === 'accepted') && role !== 'admin' && (
          <button className={secondary} disabled={busy}
            onClick={() => window.confirm('Cancel this deal?') && act('cancel')}>
            Cancel deal
          </button>
        )}

        {role !== 'admin' && !['released', 'refunded', 'cancelled'].includes(status) && (
          <>
            <textarea className={input} rows={3} maxLength={2000} value={text}
              placeholder="Message or evidence (links, tracking numbers). Both sides and Klip can see it."
              onChange={(e) => setText(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <button className={secondary} disabled={busy || text.trim().length < 10}
                onClick={() => act('comment', { reason: text })}>
                Add message
              </button>
              {canDispute && (
                <button className="rounded-lg border border-rose-300 px-4 py-2 font-medium text-rose-700 disabled:opacity-50"
                  disabled={busy || text.trim().length < 10} onClick={() => act('dispute', { reason: text })}>
                  Open dispute
                </button>
              )}
            </div>
          </>
        )}
        <Notice error={error} message={message} />
      </div>

      {deal.files && (
        <div className={card}>
          <Evidence dealId={deal.id} photos={deal.files} onAdded={load}
            canAdd={role !== 'admin' && ['funded', 'delivered', 'disputed'].includes(status)} />
        </div>
      )}

      <div className={card}>
        <h2 className="mb-3 text-lg font-bold">History</h2>
        <ul className="space-y-3 border-l-2 border-line text-sm">
          {deal.history?.map((event, i) => (
            <li key={i} className="border-l-2 border-brand -ml-0.5 pl-4">
              <span className="whitespace-pre-wrap">{event.note}</span>
              <span className="block text-xs text-slate-500">
                {event.actor} · {new Date(event.at).toLocaleString('en-KE')}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { api, Deal, getToken, money, remember } from '@/lib/api';
import Link from 'next/link';
import Evidence from '@/components/Evidence';
import Progress from '@/components/Progress';
import StatusPill from '@/components/StatusPill';
import { button, card, input, Notice, page, secondary, useAction, useUser, Waking } from '@/lib/ui';
import { useData } from '@/lib/useData';

export default function DealPage() {
  const { id } = useParams<{ id: string }>();
  const { error: userError } = useUser();
  // Loaded alongside the user, not after it
  const { data: deal, error: loadError, reload: load } = useData<Deal>(`/deals/${id}`, Boolean(getToken()));
  const [phone, setPhone] = useState('');
  const [text, setText] = useState('');
  const { busy, error, message, run } = useAction();

  if (!deal) {
    return (
      <div className={`${page} space-y-3`}>
        <Notice error={loadError || userError} />
        {!loadError && !userError && <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />}
        {!loadError && !userError && <Waking />}
      </div>
    );
  }

  const { my_role: role, status } = deal;
  const act = (action: string, body: unknown = {}) =>
    run(async () => {
      try {
        const result = await api<Deal & { message?: string }>(`/deals/${id}/${action}`, body);
        setText('');
        if (result.message) return result.message;
        remember(`/deals/${id}`, result);
      } catch (err) {
        load();
        throw err;
      }
    });

  const needsAccept = status === 'pending' && !deal.created_by_me && role !== 'admin';
  const canDispute = (status === 'funded' || status === 'delivered') && role !== 'admin';

  return (
    <div className={`${page} space-y-4`}>
      <Link href="/deals" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500">
        <ChevronLeft size={18} /> My deals
      </Link>
      <div className={`${card} space-y-4`}>
        <StatusPill status={status} />
        <h1 className="text-2xl font-bold text-ink">{deal.title}</h1>
        <p className="text-4xl font-semibold tracking-tight">{money(deal.amount)}</p>
        <Progress status={status} />
        <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-slate-700">{deal.terms}</p>
      </div>

      <div className={card}>
        <h2 className="mb-1 text-lg font-bold">The money</h2>
        <dl className="divide-y divide-slate-100 text-sm">
          <div className="flex justify-between py-2.5"><dt className="text-slate-500">Buyer pays</dt><dd>{money(deal.amount)}</dd></div>
          <div className="flex justify-between py-2.5"><dt className="text-slate-500">Klip fee</dt><dd>{money(deal.fee)}</dd></div>
          <div className="flex justify-between py-2.5 font-semibold"><dt>Seller receives</dt><dd>{money(deal.seller_gets)}</dd></div>
        </dl>
        <h2 className="mb-1 mt-4 text-lg font-bold">The people</h2>
        <dl className="divide-y divide-slate-100 text-sm">
          {([['Buyer', deal.buyer_email, 'buyer'], ['Seller', deal.seller_email, 'seller']] as const).map(([label, email, side]) => (
            <div key={label} className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-slate-500">{label}</dt>
              <dd className="flex min-w-0 items-center gap-2">
                <span className="break-all">{email}</span>
                {role === side && <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">You</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div className={`${card} space-y-3 border-l-4 border-l-accent`}>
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
            <button className={`${button} w-full`} disabled={busy} onClick={() => act('accept', { phone })}>
              Accept these terms
            </button>
          </>
        )}

        {status === 'accepted' && role === 'buyer' && (
          <>
            <input className={input} type="tel" placeholder="M-Pesa number to pay from"
              value={phone} onChange={(e) => setPhone(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <button className={`${button} flex-1`} disabled={busy || !phone} onClick={() => act('pay', { phone })}>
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
          <button className={`${button} w-full`} disabled={busy} onClick={() => act('deliver')}>I have delivered</button>
        )}

        {canDispute && role === 'buyer' && (
          <button className={`${button} w-full`} disabled={busy}
            onClick={() => window.confirm(`Pay ${deal.seller_email}? This cannot be undone.`) && act('release')}>
            I got what I paid for: release the money
          </button>
        )}

        {(status === 'pending' || status === 'accepted') && role !== 'admin' && (
          <button className={`${secondary} w-full`} disabled={busy}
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
                <button className="rounded-xl border border-rose-300 px-5 py-3 font-semibold text-rose-700 transition active:scale-[0.98] disabled:opacity-50"
                  disabled={busy || text.trim().length < 10} onClick={() => act('dispute', { reason: text })}>
                  Open dispute
                </button>
              )}
            </div>
          </>
        )}
        <Notice error={error} message={message} />
      </div>

      {deal.files && (deal.files.length > 0 || (role !== 'admin' && ['funded', 'delivered', 'disputed'].includes(status))) && (
        <div className={card}>
          <Evidence dealId={deal.id} photos={deal.files} onAdded={load}
            canAdd={role !== 'admin' && ['funded', 'delivered', 'disputed'].includes(status)} />
        </div>
      )}

      <div className={card}>
        <h2 className="mb-3 text-lg font-bold">History</h2>
        <ul className="ml-1.5 space-y-4 border-l-2 border-line text-sm">
          {deal.history?.map((event, i) => (
            <li key={i} className="relative pl-5">
              <span className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-accent" />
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

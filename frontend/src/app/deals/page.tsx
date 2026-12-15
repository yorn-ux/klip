'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, Deal, money, STATUS_LABELS } from '@/lib/api';
import Guilloche from '@/components/Guilloche';
import Progress from '@/components/Progress';
import { button, card, input, Notice, page, secondary, useAction, useUser } from '@/lib/ui';

const FINISHED = ['released', 'refunded', 'cancelled'];
const HELD = ['funded', 'delivered', 'disputed', 'release_due', 'refund_due'];

/** What this person should do next, if anything. */
function nextStep(deal: Deal) {
  if (deal.status === 'pending' && !deal.created_by_me) return 'Read and accept the terms';
  if (deal.status === 'accepted' && deal.my_role === 'buyer') return 'Pay the money in';
  if (deal.status === 'funded' && deal.my_role === 'seller') return 'Deliver, then mark it delivered';
  if (deal.status === 'delivered' && deal.my_role === 'buyer') return 'Check it and release the money';
  return null;
}

const FILTERS = {
  Open: (deal: Deal) => !FINISHED.includes(deal.status),
  'Needs you': (deal: Deal) => nextStep(deal) !== null,
  Finished: (deal: Deal) => FINISHED.includes(deal.status),
};

const blank = { title: '', terms: '', amount: '', my_role: 'buyer', other_email: '', phone: '' };

export default function Deals() {
  const router = useRouter();
  const { user, error: userError } = useUser();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<keyof typeof FILTERS>('Open');
  const { busy, error, run } = useAction();

  useEffect(() => {
    if (user) api<Deal[]>('/deals').then(setDeals).catch((e) => setLoadError(e.message));
  }, [user]);

  const set = (field: keyof typeof blank) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm({ ...form, [field]: e.target.value });

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const deal = await api<Deal>('/deals', {
        ...form,
        amount: Number(form.amount),
        phone: form.my_role === 'seller' ? form.phone : null,
      });
      router.push(`/deals/${deal.id}`);
    });
  };

  if (!user) return <div className={page}><Notice error={userError} /></div>;

  const held = (deals || []).filter((d) => HELD.includes(d.status)).reduce((sum, d) => sum + d.amount, 0);
  const waiting = (deals || []).filter(FILTERS['Needs you']).length;
  const completed = (deals || []).filter((d) => d.status === 'released').length;
  const shown = deals?.filter(FILTERS[filter]);

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        <Guilloche />
        <div className="relative mx-auto max-w-3xl px-4 py-8">
          <h1 className="text-3xl font-bold">Hello, {user.name.split(' ')[0]}</h1>
          <p className="mt-6 text-white/70">Held by Klip in your deals</p>
          <p className="font-display text-5xl font-bold text-gold">{money(held)}</p>
          <p className="mt-3 text-white/80">
            {waiting} {waiting === 1 ? 'deal needs' : 'deals need'} you, {completed} completed
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button className="rounded-full bg-gold px-5 py-2.5 font-bold text-deep" onClick={() => setOpen(!open)}>
              {open ? 'Close' : 'New deal'}
            </button>
            {user.is_admin && <Link href="/admin" className="rounded-full border border-white/30 px-5 py-2.5">Admin</Link>}
          </div>
        </div>
      </section>

      <div className={`${page} space-y-4`}>
        {open && (
          <form onSubmit={create} className={`${card} space-y-3`}>
            <h2 className="text-xl font-bold text-ink">New deal</h2>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Your side of the deal">
              {(['buyer', 'seller'] as const).map((role) => (
                <button key={role} type="button" aria-pressed={form.my_role === role}
                  className={form.my_role === role ? button : secondary}
                  onClick={() => setForm({ ...form, my_role: role })}>
                  {role === 'buyer' ? 'I am buying' : 'I am selling'}
                </button>
              ))}
            </div>
            <input className={input} type="email" required placeholder="The other person's email"
              value={form.other_email} onChange={set('other_email')} />
            <input className={input} required minLength={3} maxLength={120} placeholder="What is the deal for?"
              value={form.title} onChange={set('title')} />
            <textarea className={input} required minLength={10} maxLength={3000} rows={4}
              placeholder="Exactly what will be delivered, in what condition, and by when"
              value={form.terms} onChange={set('terms')} />
            <input className={input} type="number" required min={10} max={250000} step={1}
              placeholder="Price in KES" value={form.amount} onChange={set('amount')} />
            {form.my_role === 'seller' && (
              <input className={input} type="tel" required placeholder="Your M-Pesa number, e.g. 0712345678"
                value={form.phone} onChange={set('phone')} />
            )}
            <Notice error={error} />
            <button className={button} disabled={busy}>Create deal</button>
            <p className="text-xs text-slate-500">
              The fee comes out of the seller&apos;s amount and is shown on the deal before anyone pays.
            </p>
          </form>
        )}

        <div className="flex gap-2">
          {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((name) => (
            <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter === name ? 'bg-ink text-white' : 'text-slate-600'}`}>
              {name}
            </button>
          ))}
        </div>

        <Notice error={loadError} />
        {!deals && !loadError && <p className="text-slate-500">Loading your deals...</p>}
        {shown?.length === 0 && (
          <div className={`${card} text-center`}>
            <p className="font-display text-lg font-bold">Nothing here yet</p>
            <p className="text-slate-600">
              {filter === 'Open' ? 'Press New deal to start one and invite the other person.' : 'No deals match this view.'}
            </p>
          </div>
        )}
        {shown?.map((deal) => (
          <Link key={deal.id} href={`/deals/${deal.id}`}
            className={`${card} block space-y-3 transition hover:-translate-y-0.5`}>
            <div className="flex justify-between gap-3">
              <span className="font-display text-lg font-bold">{deal.title}</span>
              <span className="whitespace-nowrap font-bold text-ink">{money(deal.amount)}</span>
            </div>
            <p className="text-sm text-slate-600">
              You are the {deal.my_role}. {STATUS_LABELS[deal.status]}.
            </p>
            <Progress status={deal.status} />
            {nextStep(deal) && (
              <p className="inline-block rounded-full bg-gold/25 px-3 py-1 text-sm font-semibold">
                Your turn: {nextStep(deal)}
              </p>
            )}
          </Link>
        ))}
      </div>
    </>
  );
}

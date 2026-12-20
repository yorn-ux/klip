'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, Deal, money } from '@/lib/api';
import Progress from '@/components/Progress';
import StatusPill from '@/components/StatusPill';
import { button, card, input, Notice, page, secondary, useAction, useUser, Waking } from '@/lib/ui';
import { useData } from '@/lib/useData';
import { getToken } from '@/lib/api';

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
const TABS: { key: keyof typeof FILTERS; label: string }[] = [
  { key: 'Open', label: 'Active' },
  { key: 'Needs you', label: 'Your turn' },
  { key: 'Finished', label: 'Finished' },
];

const blank = { title: '', terms: '', amount: '', my_role: 'buyer', other_email: '', phone: '' };

export default function DealsPage() {
  return (
    <Suspense>
      <Deals />
    </Suspense>
  );
}

function Deals() {
  const router = useRouter();
  const wantsNew = useSearchParams().get('new');
  const { user, error: userError } = useUser();
  // Loaded alongside the user, not after it
  const { data: deals, error: loadError } = useData<Deal[]>('/deals', Boolean(getToken()));
  const [asked, setOpen] = useState(false);
  // The "New deal" button in the menu opens the form here
  const open = asked || Boolean(wantsNew);
  const [form, setForm] = useState(blank);
  const [tab, setTab] = useState<keyof typeof FILTERS>('Open');
  const { busy, error, run } = useAction();

  // The admin has no deals of their own
  useEffect(() => {
    if (user?.is_admin) router.replace('/admin');
  }, [user, router]);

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

  if (!user || user.is_admin) {
    return (
      <div className={`${page} space-y-3`}>
        <Notice error={userError} />
        {!userError && [0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100" />)}
        {!userError && <Waking />}
      </div>
    );
  }

  const all = deals || [];
  const held = all.filter((d) => HELD.includes(d.status)).reduce((sum, d) => sum + d.amount, 0);
  const count = (key: keyof typeof FILTERS) => all.filter(FILTERS[key]).length;
  // Deals waiting on this person come first
  const shown = all
    .filter(FILTERS[tab])
    .sort((a, b) => Number(nextStep(b) !== null) - Number(nextStep(a) !== null));
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const first = user.name.split(' ')[0];

  return (
    <div className={`${page} space-y-5`}>
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-bold">{greeting}, {first}</h1>
          <p className="mt-0.5 text-sm text-slate-400">{today}</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-white">
          {first[0]?.toUpperCase()}
        </span>
      </div>

      <section className="rounded-3xl bg-gradient-to-br from-slate-900 to-slate-700 p-6 text-white shadow-lg">
        <p className="text-sm text-slate-300">Held by Klip</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight">{deals ? money(held) : 'KES —'}</p>
        <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
          {[['Active', count('Open')], ['Your turn', count('Needs you')], ['Finished', count('Finished')]].map(([label, n]) => (
            <div key={label}>
              <dd className="text-2xl font-semibold">{deals ? n : '—'}</dd>
              <dt className="text-xs text-slate-300">{label}</dt>
            </div>
          ))}
        </dl>
      </section>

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
          <div className="grid grid-cols-2 gap-2">
            <button className={button} disabled={busy}>Create deal</button>
            <button type="button" className={secondary} onClick={() => {
              setOpen(false);
              router.replace('/deals');
            }}>Cancel</button>
          </div>
          <p className="text-xs text-slate-500">
            The fee comes out of the seller&apos;s amount and is shown on the deal before anyone pays.
          </p>
        </form>
      )}

      <div role="tablist" aria-label="Deals" className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
        {TABS.map(({ key, label }) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              tab === key ? 'bg-white text-ink shadow-sm' : 'text-slate-500'}`}>
            {label}{key === 'Needs you' && count(key) > 0 ? ` (${count(key)})` : ''}
          </button>
        ))}
      </div>

      <Notice error={loadError} />
      {!deals && !loadError && (
        <div className="space-y-3" aria-label="Loading your deals">
          {[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100" />)}
          <Waking />
        </div>
      )}
      {deals && shown.length === 0 && (
        <div className={`${card} flex flex-col items-center gap-2 py-10 text-center`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><FileText size={22} /></span>
          <p className="font-semibold">
            {tab === 'Open' ? 'No active deals' : tab === 'Needs you' ? 'Nothing waiting on you' : 'No finished deals yet'}
          </p>
          {tab === 'Open' && (
            <>
              <p className="text-sm text-slate-500">Start a deal and Klip holds the money until it is delivered.</p>
              <button className="mt-1 font-semibold text-accent" onClick={() => setOpen(true)}>Create your first deal</button>
            </>
          )}
        </div>
      )}
      <div className="space-y-3">
        {shown.map((deal) => {
          const other = deal.my_role === 'buyer' ? deal.seller_email : deal.buyer_email;
          const step = nextStep(deal);
          return (
            <Link key={deal.id} href={`/deals/${deal.id}`}
              className={`${card} flex gap-3 p-4 transition active:bg-slate-50 ${step ? 'border-accent/30' : ''}`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-600">
                {other[0]?.toUpperCase()}
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <p className="font-semibold leading-snug">{deal.title}</p>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate text-sm text-slate-500">
                    {deal.my_role === 'buyer' ? 'Buying from' : 'Selling to'} {other}
                  </p>
                  <p className="whitespace-nowrap font-semibold">{money(deal.amount)}</p>
                </div>
                <Progress status={deal.status} compact />
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={deal.status} />
                  {step && <span className="text-xs font-semibold text-accent">Your turn: {step}</span>}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

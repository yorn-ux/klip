'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { Zap } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, Deal, money, STATUS_LABELS } from '@/lib/api';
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
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [asked, setOpen] = useState(false);
  // The "New deal" button in the menu opens the form here
  const open = asked || Boolean(wantsNew);
  const [form, setForm] = useState(blank);
  const [loadError, setLoadError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const { busy, error, run } = useAction();

  // The admin has no deals of their own
  useEffect(() => {
    if (user?.is_admin) router.replace('/admin');
  }, [user, router]);

  useEffect(() => {
    if (user && !user.is_admin) api<Deal[]>('/deals').then(setDeals).catch((e) => setLoadError(e.message));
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

  if (!user || user.is_admin) return <div className={page}><Notice error={userError} /></div>;

  const held = (deals || []).filter((d) => HELD.includes(d.status)).reduce((sum, d) => sum + d.amount, 0);
  const shown = deals?.filter((d) => (showAll ? true : FILTERS.Open(d)));
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const first = user.name.split(' ')[0];

  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">{today}</p>
        <div className="mt-8 flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white"><Zap size={22} /></span>
            <span className="text-xl font-semibold">Klip</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent font-semibold text-white">
              {first[0]?.toUpperCase()}
            </span>
            <span className="font-medium text-slate-700">{first}</span>
          </div>
        </div>
        <section className="mt-6 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          <p className="text-slate-500">Welcome back,</p>
          <p className="mt-1 text-2xl font-semibold">{user.name}</p>
          <div className="mt-5 border-t border-slate-100 pt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Held by Klip</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight">{money(held)}</p>
          </div>
        </section>
      </div>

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

        <div className="flex items-center justify-between pt-2">
          <h2 className="text-lg font-semibold">{showAll ? 'All deals' : 'Active deals'}</h2>
          <button className="font-medium text-accent" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Active only' : 'View all'}
          </button>
        </div>

        <Notice error={loadError} />
        {!deals && !loadError && <p className="text-slate-500">Loading your deals...</p>}
        {shown?.length === 0 && (
          <div className={`${card} py-10 text-center`}>
            <p className="text-lg text-slate-500">No active deals</p>
            <button className="mt-3 font-medium text-accent" onClick={() => setOpen(true)}>Create your first deal →</button>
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
              <p className="inline-block rounded-xl bg-accent/10 px-3 py-1 text-sm font-semibold text-accent">
                Your turn: {nextStep(deal)}
              </p>
            )}
          </Link>
        ))}
      </div>
    </>
  );
}
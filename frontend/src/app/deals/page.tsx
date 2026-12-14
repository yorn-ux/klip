'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, Deal, money, STATUS_LABELS } from '@/lib/api';
import { button, card, input, Notice, secondary, useAction, useUser } from '@/lib/ui';

const blank = { title: '', terms: '', amount: '', my_role: 'buyer', other_email: '', phone: '' };

export default function Deals() {
  const router = useRouter();
  const { user, error: userError } = useUser();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [loadError, setLoadError] = useState('');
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

  if (!user) return <Notice error={userError} />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">My deals</h1>
        <div className="flex gap-2">
          {user.is_admin && <Link href="/admin" className={secondary}>Admin</Link>}
          <button className={button} onClick={() => setOpen(!open)}>{open ? 'Close' : 'New deal'}</button>
        </div>
      </div>

      {open && (
        <form onSubmit={create} className={`${card} space-y-3`}>
          <label className="block text-sm font-medium">I am the
            <select className={input} value={form.my_role} onChange={set('my_role')}>
              <option value="buyer">Buyer (I will pay)</option>
              <option value="seller">Seller (I will be paid)</option>
            </select>
          </label>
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
            Klip&apos;s fee comes out of the seller&apos;s amount and is shown on the deal before anyone pays.
          </p>
        </form>
      )}

      <Notice error={loadError} />
      {deals?.length === 0 && <p className="text-slate-600">No deals yet.</p>}
      {deals?.map((deal) => (
        <Link key={deal.id} href={`/deals/${deal.id}`} className={`${card} block`}>
          <div className="flex justify-between gap-3 font-semibold">
            <span>{deal.title}</span>
            <span className="whitespace-nowrap">{money(deal.amount)}</span>
          </div>
          <p className="text-sm text-slate-600">
            You are the {deal.my_role} · {STATUS_LABELS[deal.status]}
          </p>
        </Link>
      ))}
    </div>
  );
}

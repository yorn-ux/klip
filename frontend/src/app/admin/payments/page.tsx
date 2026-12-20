'use client';

import Link from 'next/link';
import { money } from '@/lib/api';
import Pill from '@/components/Pill';
import { card, Notice } from '@/lib/ui';
import { useData } from '@/lib/useData';

interface Payment {
  id: number;
  deal_id: number;
  title: string;
  amount: number;
  phone: string;
  status: string;
  at: string;
}

const LABELS: Record<string, string> = {
  pending: 'Prompt sent, not confirmed',
  paid: 'Paid',
  failed: 'Failed or cancelled',
  extra: 'Paid twice: refund needed',
};
const TONES = { pending: 'quiet', paid: 'green', failed: 'quiet', extra: 'rose' } as const;

export default function AdminPayments() {
  const { data: payments, error } = useData<Payment[]>('/admin/payments');

  return (
    <>
      <h1 className="text-2xl font-bold">M-Pesa payments</h1>
      <Notice error={error} />
      {payments?.length === 0 && <div className={`${card} py-8 text-center text-slate-500`}>No payments yet.</div>}
      {payments?.map((p) => (
        <div key={p.id} className={`${card} space-y-2`}>
          <div className="flex items-start justify-between gap-3">
            <Link href={`/deals/${p.deal_id}`} className="font-semibold">#{p.deal_id} {p.title}</Link>
            <span className="whitespace-nowrap font-semibold">{money(p.amount)}</span>
          </div>
          <Pill tone={TONES[p.status as keyof typeof TONES] || 'quiet'}>{LABELS[p.status] || p.status}</Pill>
          <p className="text-sm text-slate-500">{p.phone} · {new Date(p.at).toLocaleString('en-KE')}</p>
        </div>
      ))}
    </>
  );
}

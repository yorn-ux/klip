'use client';

import Link from 'next/link';
import { money } from '@/lib/api';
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

export default function AdminPayments() {
  const { data: payments, error } = useData<Payment[]>('/admin/payments');

  return (
    <>
      <h1 className="text-2xl font-bold">M-Pesa payments</h1>
      <Notice error={error} />
      {payments?.length === 0 && <p className="text-slate-600">No payments yet.</p>}
      {payments?.map((p) => (
        <div key={p.id} className={card}>
          <div className="flex justify-between gap-3">
            <Link href={`/deals/${p.deal_id}`} className="font-semibold underline">#{p.deal_id} {p.title}</Link>
            <span className="whitespace-nowrap font-bold">{money(p.amount)}</span>
          </div>
          <p className={`text-sm font-semibold ${p.status === 'paid' ? '' : 'text-accent'}`}>{LABELS[p.status]}</p>
          <p className="text-sm text-slate-500">{p.phone}, {new Date(p.at).toLocaleString('en-KE')}</p>
        </div>
      ))}
    </>
  );
}

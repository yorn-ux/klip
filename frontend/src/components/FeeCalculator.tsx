'use client';

import { useState } from 'react';
import { money } from '@/lib/api';

// Must match FEE_PERCENT on the backend
const FEE_PERCENT = Number(process.env.NEXT_PUBLIC_FEE_PERCENT || 2);

export default function FeeCalculator() {
  const [amount, setAmount] = useState(15000);
  const fee = Math.round((amount * FEE_PERCENT) / 100);

  return (
    <div className="rounded-3xl bg-white p-6 shadow-xl shadow-ink/5">
      <label htmlFor="price" className="block font-medium">Price of the deal</label>
      <p className="font-display text-4xl font-bold text-ink">{money(amount)}</p>
      <input id="price" type="range" min={500} max={250000} step={500} value={amount}
        onChange={(e) => setAmount(Number(e.target.value))} className="mt-3 w-full accent-brand" />
      <dl className="mt-5 space-y-2 border-t border-line pt-4">
        <div className="flex justify-between"><dt>Buyer pays</dt><dd className="font-semibold">{money(amount)}</dd></div>
        <div className="flex justify-between"><dt>Klip fee ({FEE_PERCENT}%)</dt><dd className="font-semibold">{money(fee)}</dd></div>
        <div className="flex justify-between"><dt>Seller receives</dt><dd className="font-semibold text-brand">{money(amount - fee)}</dd></div>
      </dl>
    </div>
  );
}

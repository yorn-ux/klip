import Link from 'next/link';
import { ChevronDown } from 'lucide-react';

export const metadata = { title: 'Help | Klip' };

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

const TOPICS = [
  ['I paid but the deal still says waiting', 'Open the deal and press Check payment. If M-Pesa took the money and it still does not change, do not pay again. Contact us with the deal number and the M-Pesa code.'],
  ['I did not get the M-Pesa prompt', 'Check the number, keep your phone on and unlocked, wait two minutes, then try again.'],
  ['The other person cannot see the deal', 'They must sign up with exactly the email you typed on the deal.'],
  ['Something is wrong with what I received', 'Do not release the money. Write what is wrong on the deal page and press Open dispute.'],
  ['I am the buyer and I forgot to release', 'If you say nothing for 3 days after the seller marks the deal delivered, Klip releases the money to the seller. Check the delivery quickly, and open a dispute if something is wrong.'],
  ['Someone asks me to pay outside Klip', 'Do not. Klip can only protect money paid through the deal.'],
  ['Someone asks for my PIN or password', 'It is a scam. Klip never asks for either.'],
];

export default function Help() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-2xl font-bold">Help</h1>
      <div className="mt-6 space-y-3">
        {TOPICS.map(([question, answer]) => (
          <details key={question} className="group rounded-2xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
              {question}
              <ChevronDown size={18} className="shrink-0 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <p className="mt-3 text-slate-600">{answer}</p>
          </details>
        ))}
      </div>
      <p className="mt-8">
        {SUPPORT ? <>Still stuck? Email <a className="font-semibold text-accent underline" href={`mailto:${SUPPORT}`}>{SUPPORT}</a>. </> : null}
        Read the <Link href="/disputes" className="underline">dispute rules</Link>.
      </p>
    </div>
  );
}

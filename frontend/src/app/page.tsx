import Link from 'next/link';
import FlowDemo from '@/components/FlowDemo';

// Must match FEE_PERCENT on the backend
const FEE_PERCENT = process.env.NEXT_PUBLIC_FEE_PERCENT || 2;

const STEPS = [
  ['Agree', 'Write what is being sold and the price. Both of you accept it.'],
  ['Pay Klip', 'The buyer pays by M-Pesa. Klip holds the money.'],
  ['Release', 'The seller delivers, the buyer confirms, the seller is paid.'],
];

const FAQ = [
  ['What if something goes wrong?', 'Do not release the money. Open a dispute on the deal and Klip decides from the proof both sides give.'],
  ['What does it cost?', `${FEE_PERCENT}% of the price, taken from the seller. Creating a deal is free.`],
  ['How much can a deal be?', 'From KES 10 to KES 250,000.'],
  ['How do I stay safe?', 'Never pay the other person directly, and never share your M-Pesa PIN. Deliver only when the deal page says Klip is holding the money.'],
];

export default function Home() {
  return (
    <div className="mx-auto max-w-xl px-5">
      <section className="py-14 text-center">
        <h1 className="text-3xl font-bold sm:text-4xl">Safe deals with people you don’t know</h1>
        <p className="mt-3 text-slate-600">Klip holds the money until you get what you paid for.</p>
        <Link href="/register" className="mt-6 inline-block rounded-full bg-accent px-6 py-3 font-semibold text-white">
          Start a deal
        </Link>
        <FlowDemo />
      </section>

      <section id="how" className="border-t border-line py-10">
        <h2 className="text-xl font-bold">How it works</h2>
        <ol className="mt-5 space-y-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-4">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-white">
                {i + 1}
              </span>
              <p><strong>{title}.</strong> <span className="text-slate-600">{text}</span></p>
            </li>
          ))}
        </ol>
      </section>

      <section id="questions" className="border-t border-line py-10">
        <h2 className="text-xl font-bold">Questions</h2>
        <div className="mt-2">
          {FAQ.map(([question, answer]) => (
            <details key={question} className="border-b border-line py-3 last:border-0">
              <summary className="cursor-pointer font-medium">{question}</summary>
              <p className="mt-2 text-slate-600">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

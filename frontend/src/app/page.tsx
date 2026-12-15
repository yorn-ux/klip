import Link from 'next/link';
import { ArrowRight, CheckCircle, FileCheck, Lock, Scale, Shield, Wallet, Briefcase, Users, Clock } from 'lucide-react';
import FlowDemo from '@/components/FlowDemo';

// Must match FEE_PERCENT on the backend
const FEE = process.env.NEXT_PUBLIC_FEE_PERCENT || 2;

const STEPS = [
  { title: 'Agreement', text: 'Buyer and seller write down what is delivered, the price and the deadline.', icon: Briefcase },
  { title: 'Secure holding', text: 'The buyer pays by M-Pesa. Klip holds the money, and the seller can see it is there.', icon: Shield },
  { title: 'Delivery', text: 'The seller delivers and marks it delivered. The buyer checks it.', icon: FileCheck },
  { title: 'Release', text: 'The buyer releases the money and the seller is paid.', icon: Wallet },
  { title: 'Dispute resolution', text: 'If they disagree, either side opens a dispute and Klip decides.', icon: Scale },
  { title: 'Record', text: 'Every step is listed on the deal with its date and time.', icon: CheckCircle },
];

const SAFE = [
  { title: 'Confirmed payments', text: 'A deal shows as paid only after Safaricom confirms it.', icon: Shield },
  { title: 'Locked terms', text: 'Nobody can edit a deal after it is created.', icon: Lock },
  { title: 'Safe sign-in', text: 'Email codes, locked after repeated wrong passwords.', icon: Clock },
  { title: 'Your PIN stays yours', text: 'You type it only on your own phone. Klip never asks.', icon: CheckCircle },
];

const FAQ = [
  ['What if the seller never delivers?', 'Do not release the money. Open a dispute and Klip decides from the proof both sides give.'],
  ['What does it cost?', `${FEE}% of the price, taken from the seller. Creating a deal is free.`],
  ['How much can one deal be?', 'From KES 10 to KES 250,000.'],
];

const dark = 'flex items-center gap-2 rounded-xl bg-ink px-6 py-3 font-medium text-white shadow-sm transition hover:bg-slate-800';

export default function Home() {
  return (
    <>
      <section className="bg-gradient-to-br from-slate-50 via-white to-slate-50">
        <div className="mx-auto max-w-6xl px-6 pb-20 pt-20">
          <div className="max-w-3xl">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Escrow for deals in Kenya
            </p>
            <h1 className="mb-6 text-5xl font-semibold leading-[1.1] tracking-tight md:text-7xl">
              Safe deals with <span className="bg-gradient-to-r from-slate-900 to-slate-600 bg-clip-text text-transparent">people you don’t know</span>
            </h1>
            <p className="mb-8 max-w-xl text-lg leading-relaxed text-slate-500">
              Klip holds the M-Pesa money until the work or goods are delivered, so neither side has to trust the other first.
            </p>
            <div className="mb-12 flex flex-wrap gap-3">
              <Link href="/register" className={dark}>Start a deal <ArrowRight size={16} /></Link>
              <a href="#how" className="rounded-xl border border-slate-200 bg-white px-6 py-3 font-medium text-slate-700">See how it works</a>
            </div>
            <FlowDemo />
          </div>
        </div>
      </section>

      <section id="how" className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto mb-16 max-w-2xl text-center">
            <h2 className="mb-4 text-3xl font-semibold tracking-tight">How Klip works</h2>
            <p className="text-slate-500">A clear process for every deal.</p>
          </div>
          <div className="grid gap-12 md:grid-cols-3">
            {STEPS.map(({ title, text, icon: Icon }, i) => (
              <div key={title} className="flex gap-4">
                <div className="text-2xl font-bold text-slate-300">0{i + 1}</div>
                <div>
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100"><Icon size={18} className="text-slate-600" /></div>
                  <h3 className="mb-1 font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-slate-500">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto mb-16 max-w-2xl text-center">
            <h2 className="mb-4 text-3xl font-semibold tracking-tight">Security you can rely on</h2>
            <p className="text-slate-500">What protects every deal.</p>
          </div>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {SAFE.map(({ title, text, icon: Icon }) => (
              <div key={title} className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100"><Icon size={18} className="text-slate-700" /></div>
                <h3 className="mb-2 font-semibold">{title}</h3>
                <p className="text-sm leading-relaxed text-slate-500">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="mx-auto mb-16 max-w-2xl text-center">
            <h2 className="mb-4 text-3xl font-semibold tracking-tight">Built for both sides of a deal</h2>
          </div>
          <div className="grid gap-8 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm"><Briefcase size={22} className="text-slate-700" /></div>
              <h3 className="mb-3 text-xl font-semibold">For buyers</h3>
              <ul className="space-y-3 text-sm text-slate-600">
                {['Your money is not released until you are happy', 'Open a dispute if something is wrong', 'See every step on the deal'].map((t) => (
                  <li key={t} className="flex gap-2"><CheckCircle size={16} className="mt-0.5 shrink-0 text-accent" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-slate-900 p-8 text-white">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white/10"><Users size={22} /></div>
              <h3 className="mb-3 text-xl font-semibold">For sellers</h3>
              <ul className="space-y-3 text-sm text-slate-300">
                {['See the money is held before you deliver', 'Get paid when the buyer releases it', 'Proof of delivery protects you in a dispute'].map((t) => (
                  <li key={t} className="flex gap-2"><CheckCircle size={16} className="mt-0.5 shrink-0 text-red-400" />{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-slate-100 bg-slate-50/50 py-20">
        <div className="mx-auto max-w-2xl px-6">
          <h2 className="mb-4 text-3xl font-semibold tracking-tight">Questions</h2>
          {FAQ.map(([q, a]) => (
            <details key={q} className="border-b border-slate-200 py-4">
              <summary className="cursor-pointer font-medium">{q}</summary>
              <p className="mt-2 text-slate-500">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="py-24 text-center">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="mb-4 text-3xl font-semibold tracking-tight md:text-4xl">Ready to make a safe deal?</h2>
          <p className="mb-8 text-lg text-slate-500">Free to start. You pay only when a deal is paid.</p>
          <Link href="/register" className={`${dark} mx-auto w-fit`}>Start a deal</Link>
        </div>
      </section>
    </>
  );
}

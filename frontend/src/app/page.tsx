import Link from 'next/link';
import FeeCalculator from '@/components/FeeCalculator';
import FlowDemo from '@/components/FlowDemo';
import Guilloche from '@/components/Guilloche';

const STEPS = [
  ['Write the deal', 'Say what will be delivered, for how much and by when. Invite the other person by email.'],
  ['Both agree', 'They sign up and accept the same words you see.'],
  ['Buyer pays Klip', 'An M-Pesa prompt goes to the buyer’s phone. We confirm the payment with Safaricom.'],
  ['Seller delivers', 'Now the seller knows the money exists, so sending goods or starting work is safer.'],
  ['Buyer releases', 'Happy with it? Release the money. Not happy? Open a dispute and the money stays put.'],
];

const PROTECTIONS = [
  ['The money waits', 'It is paid to the seller only when the buyer releases it, or after Klip decides a dispute.'],
  ['The terms stay as agreed', 'Nobody can edit a deal after creating it. If something must change, cancel before paying and start again.'],
  ['Everything is on record', 'Every acceptance, payment, message and decision is listed on the deal with its date and time.'],
  ['No fake confirmations', 'A deal shows as paid only after Safaricom confirms it. A forwarded SMS or screenshot changes nothing.'],
  ['Your M-Pesa PIN stays yours', 'You type it only into the prompt on your own phone. Klip never asks for it.'],
  ['Guessing is blocked', 'Five wrong passwords lock the account for 15 minutes, and emails are verified with a one-time code.'],
];

const USES = [
  ['Buying online', 'A phone or laptop from someone in another town.'],
  ['Freelance work', 'A logo, website or assignment with agreed delivery.'],
  ['Creator campaigns', 'A brand and a creator agreeing on posts and price.'],
  ['Trades and services', 'A carpenter, photographer or mechanic you have not used before.'],
];

const FAQ = [
  ['What if the seller never delivers?', 'Do not release the money. Open a dispute on the deal. If there is no proof of delivery, the money can be refunded to you.'],
  ['What if the buyer refuses to release it?', 'The seller opens a dispute and adds proof of delivery. Klip reviews both sides and decides.'],
  ['How fast is the seller paid?', 'Our team sends payments by hand, so it is not instant. The deal page shows when it has been sent, with the M-Pesa code.'],
  ['Can I cancel?', 'Yes, by either side, at any time before the money is paid in.'],
  ['What can one deal be worth?', 'From KES 10 up to KES 250,000.'],
  ['Does the other person need an account?', 'Yes, using the email you invite. It is how we know only they can accept.'],
];

const primary = 'rounded-full bg-gold px-6 py-3 font-bold text-deep transition hover:brightness-110';

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        <Guilloche />
        <div className="relative mx-auto grid max-w-5xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:py-24">
          <div>
            <h1 className="text-4xl font-bold leading-[1.05] sm:text-6xl">
              Pay only when you get it. Deliver only when it’s paid.
            </h1>
            <p className="mt-5 max-w-md text-lg text-white/80">
              Klip holds the M-Pesa money in the middle, so two strangers can do business safely.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/register" className={primary}>Start a deal</Link>
              <a href="#how" className="underline underline-offset-4">See how it works</a>
            </div>
          </div>
          <FlowDemo />
        </div>
      </section>

      <section id="how" className="mx-auto max-w-5xl px-4 py-16">
        <h2 className="text-3xl font-bold text-ink">How a deal works</h2>
        <ol className="mt-8 border-l-2 border-leaf/30">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="relative pb-7 pl-10 last:pb-0">
              <span className="absolute -left-4 flex h-8 w-8 items-center justify-center rounded-full bg-ink font-bold text-gold">
                {i + 1}
              </span>
              <h3 className="text-xl font-bold">{title}</h3>
              <p className="max-w-lg text-slate-600">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="max-w-xl text-3xl font-bold text-ink">What protects you</h2>
          <dl className="mt-8 grid gap-x-12 sm:grid-cols-2">
            {PROTECTIONS.map(([title, text]) => (
              <div key={title} className="border-t border-line py-5">
                <dt className="font-display text-lg font-bold">{title}</dt>
                <dd className="mt-1 text-slate-600">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="fees" className="mx-auto grid max-w-5xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center">
        <div>
          <h2 className="text-3xl font-bold text-ink">One fee, shown before anyone pays</h2>
          <p className="mt-3 max-w-md text-slate-600">
            Creating an account and a deal is free. The fee comes out of the seller’s amount.
            Slide to see what each side pays and receives.
          </p>
        </div>
        <FeeCalculator />
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-16">
        <h2 className="text-3xl font-bold text-ink">For any deal where someone has to go first</h2>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {USES.map(([title, text]) => (
            <li key={title} className="flex flex-col gap-1 py-4 sm:flex-row sm:gap-6">
              <span className="w-56 font-display text-lg font-bold">{title}</span>
              <span className="text-slate-600">{text}</span>
            </li>
          ))}
        </ul>
        <div className="mt-8 rounded-2xl bg-gold/20 p-6">
          <h3 className="text-xl font-bold">Stay safe</h3>
          <p className="mt-2 max-w-2xl">
            Never pay the other person directly to “save the fee”, and do not send goods until the deal page says
            Klip is holding the money. Check the page itself, not a message about it. Klip protects only money paid
            through the deal.
          </p>
        </div>
      </section>

      <section id="questions" className="bg-white py-16">
        <div className="mx-auto max-w-2xl px-4">
          <h2 className="text-3xl font-bold text-ink">Questions people ask</h2>
          <div className="mt-6">
            {FAQ.map(([question, answer]) => (
              <details key={question} className="border-b border-line py-4">
                <summary className="cursor-pointer text-lg font-semibold">{question}</summary>
                <p className="mt-2 text-slate-600">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-ink py-20 text-center text-white">
        <Guilloche />
        <div className="relative px-4">
          <h2 className="mb-6 text-3xl font-bold sm:text-4xl">Have a deal waiting?</h2>
          <Link href="/register" className={primary}>Start a deal</Link>
        </div>
      </section>
    </>
  );
}

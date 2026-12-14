import Link from 'next/link';

const steps = [
  ['Agree', 'One person writes down the deal and the price. The other accepts it.'],
  ['Pay in', 'The buyer pays by M-Pesa. Klip holds the money.'],
  ['Deliver', 'The seller delivers, knowing the money is already there.'],
  ['Release', 'The buyer confirms and the seller is paid. If you disagree, Klip decides.'],
];

export default function Home() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold">Do business without having to trust first</h1>
        <p className="text-slate-600">Klip holds the buyer&apos;s money until the seller delivers.</p>
        <Link href="/register" className="inline-block rounded-lg bg-slate-900 px-4 py-2 font-medium text-white">
          Create an account
        </Link>
      </div>
      <ol className="space-y-3">
        {steps.map(([title, text], i) => (
          <li key={title} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="font-semibold">{i + 1}. {title}</p>
            <p className="text-sm text-slate-600">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

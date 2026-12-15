import Link from 'next/link';

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

export default function Footer() {
  return (
    <footer className="bg-deep px-4 py-10 text-sm text-white/70">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 sm:flex-row sm:justify-between">
        <div className="max-w-xs">
          <p className="font-display text-xl font-bold text-white">Klip</p>
          <p>Escrow for deals between people in Kenya who do not know each other yet.</p>
        </div>
        <nav className="flex flex-col gap-2">
          <Link href="/#how">How it works</Link>
          <Link href="/#fees">Fees</Link>
          <Link href="/#questions">Questions</Link>
        </nav>
        <nav className="flex flex-col gap-2">
          <Link href="/help">Help</Link>
          <Link href="/disputes">Dispute rules</Link>
          <Link href="/terms">Terms of use</Link>
          <Link href="/privacy">Privacy</Link>
          {SUPPORT && <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>}
        </nav>
      </div>
    </footer>
  );
}

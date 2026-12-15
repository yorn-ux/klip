import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-slate-100 bg-white px-6 py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 text-xs text-slate-400 md:flex-row">
        <p>© {new Date().getFullYear()} Klip. Escrow for deals in Kenya.</p>
        <nav className="flex gap-6">
          <Link href="/help">Help</Link>
          <Link href="/disputes">Disputes</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}

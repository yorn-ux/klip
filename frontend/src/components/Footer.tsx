import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-line px-4 py-6 text-sm text-slate-500">
      <nav className="flex flex-wrap justify-center gap-5">
        <Link href="/help">Help</Link>
        <Link href="/disputes">Disputes</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
      </nav>
    </footer>
  );
}

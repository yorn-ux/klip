'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { getToken, setToken } from '@/lib/api';

function subscribe(onChange: () => void) {
  window.addEventListener('klip-auth', onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener('klip-auth', onChange);
    window.removeEventListener('storage', onChange);
  };
}

export default function Nav() {
  const signedIn = useSyncExternalStore(subscribe, () => Boolean(getToken()), () => false);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/95 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <Link href={signedIn ? '/deals' : '/'} className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-lg font-bold text-white">K</span>
          KLIP
        </Link>
        {signedIn ? (
          <div className="flex items-center gap-5 text-sm font-medium text-slate-600">
            <Link href="/deals">My deals</Link>
            <Link href="/account">Account</Link>
            <Link href="/help">Help</Link>
            <button onClick={() => { setToken(null); window.location.assign('/login'); }}>Sign out</button>
          </div>
        ) : (
          <div className="flex items-center gap-4 text-sm font-medium">
            <Link href="/login" className="text-slate-600">Sign in</Link>
            <Link href="/register" className="rounded-xl bg-ink px-4 py-2 text-white">Get started</Link>
          </div>
        )}
      </nav>
    </header>
  );
}

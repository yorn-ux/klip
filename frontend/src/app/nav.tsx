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
    <header className="sticky top-0 z-20 border-b border-white/10 bg-deep/95 text-white backdrop-blur">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href={signedIn ? '/deals' : '/'} className="flex items-center gap-2 font-display text-xl font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white">K</span>
          Klip
        </Link>
        {signedIn ? (
          <div className="flex items-center gap-5 text-sm">
            <Link href="/deals">My deals</Link>
            <Link href="/account">Account</Link>
            <Link href="/help">Help</Link>
            <button className="text-white/70" onClick={() => { setToken(null); window.location.assign('/login'); }}>
              Sign out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-5 text-sm">
            <Link href="/login">Sign in</Link>
            <Link href="/register" className="rounded-full bg-accent px-4 py-1.5 font-bold text-white">Start a deal</Link>
          </div>
        )}
      </nav>
    </header>
  );
}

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
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
        <Link href={signedIn ? '/deals' : '/'} className="text-lg font-bold">Klip</Link>
        {signedIn ? (
          <div className="flex gap-4 text-sm">
            <Link href="/deals">My deals</Link>
            <button onClick={() => { setToken(null); window.location.assign('/login'); }}>Sign out</button>
          </div>
        ) : (
          <Link href="/login" className="text-sm">Sign in</Link>
        )}
      </nav>
    </header>
  );
}

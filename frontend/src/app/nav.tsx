'use client';

import { useState, useSyncExternalStore } from 'react';
import { Menu, X } from 'lucide-react';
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

function signOut() {
  setToken(null);
  window.location.assign('/login');
}

export default function Nav() {
  const [menu, setMenu] = useState(false);
  const signedIn = useSyncExternalStore(subscribe, () => Boolean(getToken()), () => false);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/95 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <Link href={signedIn ? '/deals' : '/'} className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-lg font-bold text-white">K</span>
          KLIP
        </Link>
        {signedIn ? (
          <>
            <div className="hidden items-center gap-5 text-sm font-medium text-slate-600 sm:flex">
              <Link href="/deals">My deals</Link>
              <Link href="/account">Account</Link>
              <Link href="/help">Help</Link>
              <button onClick={signOut}>Sign out</button>
            </div>
            <button className="rounded-xl p-2 sm:hidden" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              {menu ? <X size={22} /> : <Menu size={22} />}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-4 text-sm font-medium">
            <Link href="/login" className="text-slate-600">Sign in</Link>
            <Link href="/register" className="rounded-xl bg-ink px-4 py-2 text-white">Get started</Link>
          </div>
        )}
      </nav>
      {signedIn && menu && (
        <div className="space-y-1 border-t border-slate-100 px-4 py-3 sm:hidden" onClick={() => setMenu(false)}>
          {[['/deals', 'My deals'], ['/account', 'Account'], ['/help', 'Help']].map(([href, label]) => (
            <Link key={href} href={href} className="block rounded-xl px-3 py-3 text-slate-700">{label}</Link>
          ))}
          <button className="block w-full rounded-xl px-3 py-3 text-left text-accent" onClick={signOut}>Sign out</button>
        </div>
      )}
    </header>
  );
}

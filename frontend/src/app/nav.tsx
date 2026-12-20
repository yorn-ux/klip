'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { CircleHelp, House, Plus, Shield, User as UserIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api, getToken, setToken, User } from '@/lib/api';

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
  const path = usePathname();
  const signedIn = useSyncExternalStore(subscribe, () => Boolean(getToken()), () => false);
  const [isAdmin, setAdmin] = useState(false);
  const admin = signedIn && isAdmin;

  // Admins have no deals of their own, so they get the admin area instead
  useEffect(() => {
    if (!signedIn) return;
    api<User>('/auth/me').then((u) => setAdmin(u.is_admin)).catch(() => {});
  }, [signedIn]);

  // Leaves room under the page for the phone's bottom bar
  useEffect(() => {
    document.body.classList.toggle('has-tabbar', signedIn);
    return () => document.body.classList.remove('has-tabbar');
  }, [signedIn]);

  const home = admin ? '/admin' : '/deals';
  const links = admin
    ? [{ href: '/admin', label: 'Admin', icon: Shield }]
    : [{ href: '/deals', label: 'Deals', icon: House }];
  links.push(
    { href: '/account', label: 'Account', icon: UserIcon },
    { href: '/help', label: 'Help', icon: CircleHelp },
  );
  const on = (href: string) => path === href || path.startsWith(href + '/');

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link href={signedIn ? home : '/'} className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-lg font-bold text-white">K</span>
            KLIP
          </Link>
          {signedIn ? (
            <div className="hidden items-center gap-6 text-sm font-medium sm:flex">
              {links.map(({ href, label }) => (
                <Link key={href} href={href} aria-current={on(href) ? 'page' : undefined}
                  className={`border-b-2 py-1 ${on(href) ? 'border-accent text-ink' : 'border-transparent text-slate-600'}`}>
                  {label}
                </Link>
              ))}
              {!admin && (
                <Link href="/deals?new=1" className="rounded-xl bg-accent px-4 py-2 text-white">New deal</Link>
              )}
              <button className="text-slate-600" onClick={signOut}>Sign out</button>
            </div>
          ) : (
            <div className="flex items-center gap-4 text-sm font-medium">
              <Link href="/login" className="text-slate-600">Sign in</Link>
              <Link href="/register" className="rounded-xl bg-ink px-4 py-2 text-white">Get started</Link>
            </div>
          )}
        </nav>
      </header>

      {signedIn && (
        <nav aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
          <ul className="mx-auto flex max-w-md items-end justify-around px-2 pt-1.5">
            {links.slice(0, 1).map(({ href, label, icon: Icon }) => (
              <Tab key={href} href={href} label={label} active={on(href)} icon={<Icon size={22} />} />
            ))}
            {!admin && (
              <li>
                <Link href="/deals?new=1" aria-label="New deal"
                  className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white shadow-md">
                  <Plus size={26} />
                </Link>
              </li>
            )}
            {links.slice(1).map(({ href, label, icon: Icon }) => (
              <Tab key={href} href={href} label={label} active={on(href)} icon={<Icon size={22} />} />
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

function Tab({ href, label, active, icon }: { href: string; label: string; active: boolean; icon: React.ReactNode }) {
  return (
    <li>
      <Link href={href} aria-current={active ? 'page' : undefined}
        className={`flex min-w-16 flex-col items-center gap-0.5 px-2 py-1 text-xs font-medium ${active ? 'text-accent' : 'text-slate-500'}`}>
        {icon}
        {label}
      </Link>
    </li>
  );
}

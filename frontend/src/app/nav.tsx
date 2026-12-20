'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { CircleHelp, EllipsisVertical, House, Plus, Shield, User as UserIcon } from 'lucide-react';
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

type Item = { href: string; label: string } | 'line' | 'signout';

const ADMIN_PAGES = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/queue', label: 'Queue' },
  { href: '/admin/deals', label: 'Deals' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/payments', label: 'Payments' },
  { href: '/admin/log', label: 'Activity' },
  { href: '/admin/settings', label: 'Settings' },
];
const COMMON = [
  { href: '/account', label: 'Account' },
  { href: '/help', label: 'Help' },
];

/** The 3-dots button and the list of buttons it opens. */
function Dots({ items, active, className }: { items: Item[]; active: (href: string) => boolean; className: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className={`relative ${className}`}>
      <button aria-label="Menu" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}
        className="rounded-xl p-2 text-slate-700 hover:bg-slate-100">
        <EllipsisVertical size={22} />
      </button>
      {open && (
        <>
          <button aria-hidden tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} />
          <div role="menu" onClick={() => setOpen(false)}
            className="absolute right-0 top-full z-40 mt-2 w-56 rounded-2xl border border-slate-100 bg-white p-2 shadow-lg">
            {items.map((item, i) => {
              if (item === 'line') return <div key={i} className="my-1 border-t border-slate-100" />;
              if (item === 'signout') {
                return (
                  <button key={i} role="menuitem" onClick={signOut}
                    className="block w-full rounded-xl px-3 py-2.5 text-left font-medium text-accent hover:bg-slate-50">
                    Sign out
                  </button>
                );
              }
              return (
                <Link key={item.href + item.label} href={item.href} role="menuitem"
                  aria-current={active(item.href) ? 'page' : undefined}
                  className={`block rounded-xl px-3 py-2.5 font-medium hover:bg-slate-50 ${
                    active(item.href) ? 'text-accent' : 'text-slate-700'}`}>
                  {item.label}
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function Nav() {
  const path = usePathname();
  const signedIn = useSyncExternalStore(subscribe, () => Boolean(getToken()), () => false);
  const [isAdmin, setAdmin] = useState(false);
  const admin = signedIn && isAdmin;

  // Admins have no deals of their own, so their menu is the admin pages
  useEffect(() => {
    if (!signedIn) return;
    api<User>('/auth/me').then((u) => setAdmin(u.is_admin)).catch(() => {});
  }, [signedIn]);

  const active = (href: string) => (href === '/admin' ? path === '/admin' : path === href || path.startsWith(href + '/'));
  const main = admin ? ADMIN_PAGES : [{ href: '/deals', label: 'Deals' }];
  const everything: Item[] = [
    ...main,
    ...(admin ? [] : [{ href: '/deals?new=1', label: 'New deal' }]),
    'line', ...COMMON, 'line', 'signout',
  ];

  // Leaves room under the page for the bottom buttons
  useEffect(() => {
    document.body.classList.toggle('has-tabbar', signedIn);
    return () => document.body.classList.remove('has-tabbar');
  }, [signedIn]);

  const tabs = [
    admin ? { href: '/admin', label: 'Admin', icon: Shield } : { href: '/deals', label: 'Deals', icon: House },
    { href: '/account', label: 'Account', icon: UserIcon },
    { href: '/help', label: 'Help', icon: CircleHelp },
  ];

  return (
    <>
    <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <Link href={signedIn ? (admin ? '/admin' : '/deals') : '/'} className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 text-lg font-bold text-white">K</span>
          KLIP
        </Link>
        {signedIn ? (
          <div className="flex items-center gap-1">
            <div className="hidden items-center gap-5 text-sm font-medium lg:flex">
              {main.map(({ href, label }) => (
                <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined}
                  className={`border-b-2 py-1 ${active(href) ? 'border-accent text-ink' : 'border-transparent text-slate-600'}`}>
                  {label}
                </Link>
              ))}
              {!admin && COMMON.map(({ href, label }) => (
                <Link key={href} href={href} aria-current={active(href) ? 'page' : undefined}
                  className={`border-b-2 py-1 ${active(href) ? 'border-accent text-ink' : 'border-transparent text-slate-600'}`}>
                  {label}
                </Link>
              ))}
              {!admin && <Link href="/deals?new=1" className="rounded-xl bg-accent px-4 py-2 text-white">New deal</Link>}
              {!admin && <button className="text-slate-600" onClick={signOut}>Sign out</button>}
            </div>
            {/* Small screens: everything in the 3 dots. Laptops: only the admin's extras. */}
            <Dots items={everything} active={active} className="lg:hidden" />
            {admin && <Dots items={[...COMMON, 'line', 'signout']} active={active} className="hidden lg:block" />}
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
        className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto flex max-w-md items-end justify-around px-2 pt-1.5">
          <Tab {...tabs[0]} active={active(tabs[0].href)} />
          {!admin && (
            <li>
              <Link href="/deals?new=1" aria-label="New deal"
                className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white shadow-md">
                <Plus size={26} />
              </Link>
            </li>
          )}
          <Tab {...tabs[1]} active={active(tabs[1].href)} />
          <Tab {...tabs[2]} active={active(tabs[2].href)} />
        </ul>
      </nav>
    )}
    </>
  );
}

function Tab({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof House; active: boolean }) {
  return (
    <li>
      <Link href={href} aria-current={active ? 'page' : undefined}
        className={`flex min-w-16 flex-col items-center gap-0.5 px-2 py-1 text-xs font-medium ${active ? 'text-accent' : 'text-slate-500'}`}>
        <Icon size={22} />
        {label}
      </Link>
    </li>
  );
}

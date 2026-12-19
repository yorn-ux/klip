'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Notice, page, useUser } from '@/lib/ui';

const TABS = [
  ['/admin', 'Overview'],
  ['/admin/queue', 'Queue'],
  ['/admin/deals', 'Deals'],
  ['/admin/users', 'Users'],
  ['/admin/payments', 'Payments'],
  ['/admin/log', 'Activity'],
  ['/admin/settings', 'Settings'],
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { user, error } = useUser();

  if (!user) return <div className={page}><Notice error={error} /></div>;
  // The backend refuses non-admins too; this only avoids showing empty pages
  if (!user.is_admin) return <p className={page}>This area is for the Klip admin.</p>;

  if (user.admin_needs_two_step) {
    return (
      <div className={`${page} space-y-3`}>
        <h1 className="text-2xl font-bold">One step first</h1>
        <p className="text-slate-600">The admin area needs two-step sign-in, because it moves money.</p>
        <Link href="/account" className="inline-block rounded-xl bg-ink px-5 py-2.5 font-medium text-white">Turn it on</Link>
      </div>
    );
  }

  return (
    <>
      <nav aria-label="Admin" className="overflow-x-auto bg-ink">
        <ul className="mx-auto flex max-w-3xl gap-1 px-4 py-2">
          {TABS.map(([href, label]) => (
            <li key={href}>
              <Link href={href} aria-current={path === href ? 'page' : undefined}
                className={`block whitespace-nowrap rounded-xl px-4 py-1.5 text-sm font-semibold ${
                  path === href ? 'bg-accent text-white' : 'text-white/70'}`}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className={`${page} space-y-4`}>{children}</div>
    </>
  );
}

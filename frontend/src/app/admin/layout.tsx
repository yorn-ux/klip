'use client';

import Link from 'next/link';
import { Notice, page, useUser } from '@/lib/ui';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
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

  return <div className={`${page} space-y-4`}>{children}</div>;
}

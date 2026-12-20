'use client';

import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { button, card, Notice, page, useUser } from '@/lib/ui';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, error } = useUser();

  if (!user) return <div className={page}><Notice error={error} /></div>;
  // The backend refuses non-admins too; this only avoids showing empty pages
  if (!user.is_admin) return <p className={page}>This area is for the Klip admin.</p>;

  if (user.admin_needs_two_step) {
    return (
      <div className={page}>
        <div className={`${card} flex flex-col items-center gap-3 py-10 text-center`}>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-accent"><ShieldCheck size={24} /></span>
          <h1 className="text-2xl font-bold">One step first</h1>
          <p className="max-w-sm text-slate-600">The admin area needs two-step sign-in, because it moves money.</p>
          <Link href="/account" className={button}>Turn it on</Link>
        </div>
      </div>
    );
  }

  return <div className={`${page} space-y-4`}>{children}</div>;
}

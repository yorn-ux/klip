'use client';

import { card, Notice } from '@/lib/ui';
import { useData } from '@/lib/useData';

interface Entry {
  id: number;
  actor: string;
  action: string;
  at: string;
}

export default function AdminActivity() {
  const { data: entries, error } = useData<Entry[]>('/admin/log');

  return (
    <>
      <h1 className="text-2xl font-bold">Admin activity</h1>
      <Notice error={error} />
      {entries?.length === 0 && <p className="text-slate-600">Nothing has been done yet.</p>}
      {!!entries?.length && (
        <ul className={`${card} divide-y divide-line`}>
          {entries.map((entry) => (
            <li key={entry.id} className="py-3 text-sm">
              {entry.action}
              <span className="block text-xs text-slate-500">
                {entry.actor}, {new Date(entry.at).toLocaleString('en-KE')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

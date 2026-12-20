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
      {entries?.length === 0 && <div className={`${card} py-8 text-center text-slate-500`}>Nothing has been done yet.</div>}
      {!!entries?.length && (
        <div className={card}>
          <ul className="ml-1.5 space-y-4 border-l-2 border-line text-sm">
            {entries.map((entry) => (
              <li key={entry.id} className="relative pl-5">
                <span className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-accent" />
                {entry.action}
                <span className="block text-xs text-slate-500">
                  {entry.actor} · {new Date(entry.at).toLocaleString('en-KE')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

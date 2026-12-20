'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import Pill from '@/components/Pill';
import { button, card, input, Notice, secondary, useAction } from '@/lib/ui';
import { useData } from '@/lib/useData';

interface Client {
  id: number;
  name: string;
  email: string;
  verified: boolean;
  blocked: boolean;
  is_admin: boolean;
  deals: number;
  joined: string;
}

export default function AdminUsers() {
  const [q, setQ] = useState('');
  const { data: users, error, reload } = useData<Client[]>(`/admin/users?${new URLSearchParams({ q })}`);
  const action = useAction();

  const block = (user: Client) => {
    const verb = user.blocked ? 'Unblock' : 'Block';
    if (!window.confirm(`${verb} ${user.email}?`)) return;
    action.run(async () => {
      await api(`/admin/users/${user.id}/block`, { blocked: !user.blocked });
      reload();
    });
  };

  return (
    <>
      <h1 className="text-2xl font-bold">Users</h1>
      <input className={input} placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
      <Notice error={error || action.error} />
      {users?.length === 0 && <div className={`${card} py-8 text-center text-slate-500`}>No users match.</div>}
      {users?.map((user) => (
        <div key={user.id} className={`${card} flex items-center gap-3 p-4`}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 font-semibold text-slate-600">
            {user.name[0]?.toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-semibold">{user.name}</p>
            <p className="break-all text-sm text-slate-500">{user.email}</p>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              {user.is_admin && <Pill tone="dark">Admin</Pill>}
              {user.blocked && <Pill tone="rose">Blocked</Pill>}
              {!user.verified && <Pill>Email not verified</Pill>}
              <span>{user.deals} deals · joined {new Date(user.joined).toLocaleDateString('en-KE')}</span>
            </div>
          </div>
          {!user.is_admin && (
            <button className={`${user.blocked ? button : secondary} shrink-0 px-4 py-2 text-sm`} disabled={action.busy} onClick={() => block(user)}>
              {user.blocked ? 'Unblock' : 'Block'}
            </button>
          )}
        </div>
      ))}
    </>
  );
}

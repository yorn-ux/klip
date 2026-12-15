'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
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
      {users?.length === 0 && <p className="text-slate-600">No users match.</p>}
      {users?.map((user) => (
        <div key={user.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
          <div className="min-w-0">
            <p className="font-semibold">{user.name}{user.is_admin && ' (admin)'}</p>
            <p className="break-all text-sm text-slate-600">{user.email}</p>
            <p className="text-sm text-slate-500">
              {user.deals} deals, joined {new Date(user.joined).toLocaleDateString('en-KE')}
              {!user.verified && ', email not verified'}
            </p>
            {user.blocked && <p className="text-sm font-semibold text-accent">Blocked</p>}
          </div>
          {!user.is_admin && (
            <button className={user.blocked ? button : secondary} disabled={action.busy} onClick={() => block(user)}>
              {user.blocked ? 'Unblock' : 'Block'}
            </button>
          )}
        </div>
      ))}
    </>
  );
}

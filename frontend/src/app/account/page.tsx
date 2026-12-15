'use client';

import { useState } from 'react';
import { api, setToken } from '@/lib/api';
import { button, card, input, Notice, page, useAction, useUser } from '@/lib/ui';

export default function Account() {
  const { user, error: userError } = useUser();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, message, run } = useAction();

  if (!user) return <div className={page}><Notice error={userError} /></div>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const data = await api<{ token: string }>('/auth/change-password', { current, password });
      setToken(data.token);
      setCurrent('');
      setPassword('');
      return 'Password changed. Your other devices have been signed out.';
    });
  };

  return (
    <div className={`${page} space-y-4`}>
      <h1 className="text-2xl font-bold">Your account</h1>
      <div className={card}>
        <p className="font-semibold">{user.name}</p>
        <p className="break-all text-slate-600">{user.email}</p>
      </div>
      <form onSubmit={submit} className={`${card} space-y-3`}>
        <h2 className="text-lg font-bold">Change password</h2>
        <input className={input} type="password" required placeholder="Current password" value={current}
          onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        <input className={input} type="password" required minLength={8} placeholder="New password (8+ characters)"
          value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        <Notice error={error} message={message} />
        <button className={button} disabled={busy}>Change password</button>
      </form>
    </div>
  );
}

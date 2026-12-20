'use client';

import { useState } from 'react';
import { api, setToken, User } from '@/lib/api';
import { button, card, input, Notice, page, secondary, useAction, useUser } from '@/lib/ui';

function TwoStep({ user }: { user: User }) {
  const [on, setOn] = useState(user.two_step);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, message, run } = useAction();

  return (
    <div className={`${card} space-y-3`}>
      <h2 className="text-lg font-bold">Two-step sign-in</h2>
      {user.admin_needs_two_step && (
        <p className="rounded-xl bg-accent/10 p-3 text-sm font-semibold text-accent">
          Admin access stays locked until you turn this on.
        </p>
      )}
      {!on && !setup && (
        <>
          <p className="text-sm text-slate-600">
            Sign-in will also need a 6-digit code from an authenticator app such as Google Authenticator.
          </p>
          <button className={button} disabled={busy} onClick={() => run(async () => {
            setSetup(await api<{ secret: string; uri: string }>('/auth/2fa/setup', {}));
          })}>Set up</button>
        </>
      )}
      {!on && setup && (
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api('/auth/2fa/enable', { code });
            setOn(true);
            setSetup(null);
            setCode('');
            return 'Two-step sign-in is on.';
          });
        }}>
          <p className="text-sm text-slate-600">
            On this phone, tap the button to add Klip to your authenticator app. On another device, type the key in by hand.
          </p>
          <a href={setup.uri} className={`${secondary} block text-center`}>Add to authenticator app</a>
          <p className="break-all rounded-xl bg-slate-50 p-3 font-mono text-sm">{setup.secret}</p>
          <input className={input} inputMode="numeric" required maxLength={6} placeholder="6-digit code"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))} />
          <Notice error={error} />
          <button className={button} disabled={busy}>Turn on</button>
        </form>
      )}
      {on && (
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api('/auth/2fa/disable', { password, code });
            setOn(false);
            setPassword('');
            setCode('');
            return 'Two-step sign-in is off.';
          });
        }}>
          <p className="text-sm font-semibold">It is on.</p>
          <input className={input} type="password" required placeholder="Password" value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          <input className={input} inputMode="numeric" required maxLength={6} placeholder="6-digit code"
            value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))} />
          <Notice error={error} message={message} />
          <button className={secondary} disabled={busy}>Turn off</button>
        </form>
      )}
      {!on && !setup && <Notice error={error} message={message} />}
    </div>
  );
}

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
      <div className={`${card} flex items-center gap-4`}>
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent text-xl font-semibold text-white">
          {user.name[0]?.toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="text-lg font-semibold">{user.name}</p>
          <p className="break-all text-sm text-slate-500">{user.email}</p>
        </div>
      </div>
      <TwoStep user={user} />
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

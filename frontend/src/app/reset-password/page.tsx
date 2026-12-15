'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { api } from '@/lib/api';
import { button, card, input, Notice, useAction } from '@/lib/ui';

/** Without a token: ask for a link. With one: set the new password. */
function Reset() {
  const token = useSearchParams().get('token');
  const [value, setValue] = useState('');
  const [done, setDone] = useState(false);
  const { busy, error, message, run } = useAction();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const result = token
        ? await api<{ message: string }>('/auth/reset', { token, password: value })
        : await api<{ message: string }>('/auth/forgot', { email: value });
      setDone(Boolean(token));
      return result.message;
    });
  };

  return (
    <form onSubmit={submit} className={`${card} space-y-3`}>
      <h1 className="text-2xl font-bold text-ink">{token ? 'Set a new password' : 'Forgot password'}</h1>
      {!done && (
        <>
          <input key={token ? 'password' : 'email'} className={input} required value={value}
            type={token ? 'password' : 'email'} minLength={token ? 8 : undefined}
            placeholder={token ? 'New password (8+ characters)' : 'Email'}
            autoComplete={token ? 'new-password' : 'email'} onChange={(e) => setValue(e.target.value)} />
          <button className={`${button} w-full`} disabled={busy}>
            {token ? 'Save password' : 'Send reset link'}
          </button>
        </>
      )}
      <Notice error={error} message={message} />
      <p className="text-sm"><Link href="/login" className="underline">Back to sign in</Link></p>
    </form>
  );
}

export default function ResetPage() {
  return (
    <AuthShell>
      <Suspense>
        <Reset />
      </Suspense>
    </AuthShell>
  );
}

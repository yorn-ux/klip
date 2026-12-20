'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { api, setToken } from '@/lib/api';
import { button, input, Notice, useAction } from '@/lib/ui';

function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const { busy, error, run } = useAction();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      try {
        const data = await api<{ token?: string; needs_code?: boolean }>('/auth/login', { email, password, code: code || undefined });
        if (data.needs_code || !data.token) {
          setNeedsCode(true);
          return;
        }
        setToken(data.token);
        router.push('/deals');
      } catch (err) {
        if (err instanceof Error && err.message === 'Email not verified') {
          router.push(`/register?verify=${encodeURIComponent(email)}`);
          return;
        }
        throw err;
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <h1 className="text-2xl font-bold text-ink">Welcome back</h1>
      <input className={input} type="email" required placeholder="Email" value={email}
        onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <input className={input} type="password" required placeholder="Password" value={password}
        onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      {needsCode && (
        <input className={input} inputMode="numeric" autoComplete="one-time-code" required autoFocus maxLength={6}
          placeholder="6-digit code from your authenticator app" value={code}
          onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))} />
      )}
      <Notice error={error} />
      <button className={`${button} w-full`} disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      <p className="flex justify-between text-sm">
        <Link href="/reset-password" className="text-slate-500">Forgot password?</Link>
        <Link href="/register" className="font-semibold text-accent">Create account</Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell>
      <Login />
    </AuthShell>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, setToken } from '@/lib/api';
import { button, card, input, Notice, useAction } from '@/lib/ui';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      try {
        const data = await api<{ token: string }>('/auth/login', { email, password });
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
    <form onSubmit={submit} className={`${card} space-y-3`}>
      <h1 className="text-xl font-bold">Sign in</h1>
      <input className={input} type="email" required placeholder="Email" value={email}
        onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <input className={input} type="password" required placeholder="Password" value={password}
        onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
      <Notice error={error} />
      <button className={`${button} w-full`} disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      <p className="flex justify-between text-sm">
        <Link href="/reset-password" className="underline">Forgot password?</Link>
        <Link href="/register" className="underline">Create account</Link>
      </p>
    </form>
  );
}

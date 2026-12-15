'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import AuthShell from '@/components/AuthShell';
import { api, setToken } from '@/lib/api';
import { button, card, input, Notice, useAction } from '@/lib/ui';

function Register() {
  const router = useRouter();
  const unverified = useSearchParams().get('verify') || '';
  const [step, setStep] = useState<'details' | 'code'>(unverified ? 'code' : 'details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(unverified);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const { busy, error, message, run } = useAction();

  const register = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('/auth/register', { name, email, password });
      setStep('code');
    });
  };

  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const data = await api<{ token: string }>('/auth/verify', { email, code, password });
      setToken(data.token);
      router.push('/deals');
    });
  };

  if (step === 'code') {
    return (
      <form onSubmit={verify} className={`${card} space-y-3`}>
        <h1 className="text-2xl font-bold text-ink">Check your email</h1>
        <p className="text-sm text-slate-600">Enter the 6-digit code sent to {email}.</p>
        <input className={input} inputMode="numeric" required minLength={6} maxLength={6} placeholder="Code"
          value={code} onChange={(e) => setCode(e.target.value.trim())} autoComplete="one-time-code" />
        {unverified && (
          <input className={input} type="password" required placeholder="Your password" value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        )}
        <Notice error={error} message={message} />
        <button className={`${button} w-full`} disabled={busy}>Verify</button>
        <button type="button" className="text-sm underline" disabled={busy}
          onClick={() => run(async () => (await api<{ message: string }>('/auth/resend', { email })).message)}>
          Send a new code
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={register} className={`${card} space-y-3`}>
      <h1 className="text-2xl font-bold text-ink">Create account</h1>
      <input className={input} required minLength={2} placeholder="Full name" value={name}
        onChange={(e) => setName(e.target.value)} autoComplete="name" />
      <input className={input} type="email" required placeholder="Email" value={email}
        onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <input className={input} type="password" required minLength={8} placeholder="Password (8+ characters)"
        value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
      <Notice error={error} />
      <button className={`${button} w-full`} disabled={busy}>{busy ? 'Creating...' : 'Create account'}</button>
      <p className="text-sm">Already registered? <Link href="/login" className="underline">Sign in</Link></p>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <AuthShell>
      <Suspense>
        <Register />
      </Suspense>
    </AuthShell>
  );
}

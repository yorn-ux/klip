'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const inputClass =
  'w-full px-4 py-3.5 bg-slate-50 rounded-2xl focus:bg-white focus:ring-2 focus:ring-slate-900 outline-none';

function ResetForm() {
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setError('Passwords do not match');

    setIsLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/v1/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, new_password: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not reset password');
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <p className="text-center text-slate-600">
        This link is incomplete.{' '}
        <Link href="/auth/recover" className="font-bold underline">Request a new one</Link>
      </p>
    );
  }

  if (done) {
    return (
      <p className="text-center text-slate-600">
        Password updated.{' '}
        <Link href="/auth/login" className="font-bold underline">Sign in</Link>
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input type="password" required minLength={8} value={password} autoComplete="new-password"
        onChange={(e) => setPassword(e.target.value)} placeholder="New password (8+ characters)" className={inputClass} />
      <input type="password" required minLength={8} value={confirm} autoComplete="new-password"
        onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat new password" className={inputClass} />
      {error && <p className="text-sm font-medium text-rose-600">{error}</p>}
      <button type="submit" disabled={isLoading}
        className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold disabled:opacity-70">
        {isLoading ? 'Saving...' : 'Set new password'}
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen bg-white text-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-[420px]">
        <h1 className="text-3xl font-bold tracking-tight text-center mb-8">Set a new password</h1>
        <Suspense fallback={null}>
          <ResetForm />
        </Suspense>
      </div>
    </main>
  );
}

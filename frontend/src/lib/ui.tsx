'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getToken, User } from './api';

export const input =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-slate-900';
export const button =
  'rounded-lg bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-50';
export const secondary =
  'rounded-lg border border-slate-300 bg-white px-4 py-2 font-medium text-slate-800 disabled:opacity-50';
export const card = 'rounded-xl border border-slate-200 bg-white p-5';

/** The signed-in user. Sends visitors without a session to the sign-in page. */
export function useUser() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getToken()) {
      router.replace('/login');
      return;
    }
    api<User>('/auth/me').then(setUser).catch((e) => setError(e.message));
  }, [router]);

  return { user, error };
}

/** Runs one action at a time and keeps its error or success message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const run = async (action: () => Promise<string | void>) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await action();
      if (result) setMessage(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, message, run };
}

export function Notice({ error, message }: { error?: string; message?: string }) {
  if (error) return <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>;
  if (message) return <p role="status" className="text-sm font-medium text-emerald-700">{message}</p>;
  return null;
}

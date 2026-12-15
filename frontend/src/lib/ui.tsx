'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getToken, User } from './api';

export const input =
  'w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-leaf';
export const button =
  'rounded-full bg-ink px-5 py-2.5 font-semibold text-white transition hover:bg-leaf disabled:opacity-40';
export const secondary =
  'rounded-full border border-line bg-white px-5 py-2.5 font-semibold text-ink transition hover:border-ink disabled:opacity-40';
export const card = 'rounded-2xl bg-white p-5 shadow-lg shadow-ink/5';

/** Narrow column for signed-in pages. */
export const page = 'mx-auto w-full max-w-3xl px-4 py-8';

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

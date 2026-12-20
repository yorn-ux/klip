'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getToken, User } from './api';
import { useData } from './useData';

export const input =
  'w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none placeholder:text-slate-400 focus:border-ink';
export const button =
  'rounded-xl bg-ink px-5 py-3 font-semibold text-white transition hover:bg-brand active:scale-[0.98] disabled:opacity-40';
export const secondary =
  'rounded-xl border border-line bg-white px-5 py-3 font-semibold text-ink transition hover:border-ink active:scale-[0.98] disabled:opacity-40';
export const card = 'rounded-2xl border border-slate-100 bg-white p-5 shadow-sm';

/** Shown only if loading takes a while: free servers go to sleep when nobody is using them. */
export function Waking() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  return <p role="status" className="py-2 text-center text-sm text-slate-500">Klip&apos;s server is waking up. The first load can take up to a minute.</p>;
}

/** Narrow column for signed-in pages. */
export const page = 'mx-auto w-full max-w-3xl px-4 py-8';

/** The signed-in user. Sends visitors without a session to the sign-in page. */
export function useUser() {
  const router = useRouter();
  const signedIn = Boolean(getToken());
  const { data: user, error } = useData<User>('/auth/me', signedIn);

  useEffect(() => {
    if (!signedIn) router.replace('/login');
  }, [signedIn, router]);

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
  if (message) return <p role="status" className="text-sm font-medium text-ink">{message}</p>;
  return null;
}

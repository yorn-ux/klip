'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { api, peek, subscribeAnswers } from './api';

/**
 * Loads data from the backend. If the page has seen it before, that is shown at once
 * while a fresh copy loads. Pass `enabled = false` to wait.
 */
export function useData<T>(path: string, enabled = true) {
  const data = useSyncExternalStore(
    subscribeAnswers,
    () => peek<T>(path),
    () => undefined,
  );
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    api<T>(path)
      .then(() => setError(''))
      .catch((e) => setError(e.message));
  }, [path]);

  useEffect(() => {
    if (enabled) reload();
  }, [reload, enabled]);

  return { data: data ?? null, error, reload };
}

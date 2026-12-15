'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

/** Loads data from the backend, and again when asked or when the address changes. */
export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    api<T>(path)
      .then((result) => {
        setData(result);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, reload };
}

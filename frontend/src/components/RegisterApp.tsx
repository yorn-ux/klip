'use client';

import { useEffect } from 'react';

// Lets phones offer "Install app". Stores nothing private (see public/sw.js).
export default function RegisterApp() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
  return null;
}

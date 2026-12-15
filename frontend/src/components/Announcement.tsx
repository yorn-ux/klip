'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

/** A message the admin can show on every page. */
export default function Announcement() {
  const [text, setText] = useState('');

  useEffect(() => {
    api<{ announcement: string }>('/site').then((s) => setText(s.announcement)).catch(() => {});
  }, []);

  if (!text) return null;
  return <p role="status" className="bg-accent px-4 py-2 text-center text-sm font-semibold text-white">{text}</p>;
}

'use client';

import { useData } from '@/lib/useData';

/** A message the admin can show on every page. */
export default function Announcement() {
  const { data } = useData<{ announcement: string }>('/site');
  const text = data?.announcement;

  if (!text) return null;
  return <p role="status" className="bg-accent px-4 py-2 text-center text-sm font-semibold text-white">{text}</p>;
}

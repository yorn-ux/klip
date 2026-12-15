'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { button, card, input, Notice, useAction } from '@/lib/ui';
import { useData } from '@/lib/useData';

interface Settings {
  signups_open: boolean;
  deals_open: boolean;
  announcement: string;
}

function Form({ initial }: { initial: Settings }) {
  const [form, setForm] = useState(initial);
  const { busy, error, message, run } = useAction();

  const toggle = (key: 'signups_open' | 'deals_open', label: string) => (
    <label className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <input type="checkbox" className="h-6 w-6 accent-accent" checked={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />
    </label>
  );

  return (
    <form className={`${card} space-y-4`} onSubmit={(e) => {
      e.preventDefault();
      run(async () => {
        await api('/admin/settings', form);
        return 'Saved';
      });
    }}>
      {toggle('signups_open', 'Allow new sign-ups')}
      {toggle('deals_open', 'Allow new deals')}
      <label className="block">
        Announcement shown on every page (leave empty for none)
        <textarea className={`${input} mt-1`} maxLength={300} rows={3} value={form.announcement}
          onChange={(e) => setForm({ ...form, announcement: e.target.value })} />
      </label>
      <Notice error={error} message={message} />
      <button className={button} disabled={busy}>Save settings</button>
    </form>
  );
}

export default function AdminSettings() {
  const { data, error } = useData<Settings>('/admin/settings');

  return (
    <>
      <h1 className="text-2xl font-bold">Site controls</h1>
      <Notice error={error} />
      {data && <Form initial={data} />}
    </>
  );
}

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

function Switch({ on, label, hint, onChange }: { on: boolean; label: string; hint: string; onChange: (on: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-slate-500">{hint}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-slate-300'}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
      </button>
    </div>
  );
}

function Form({ initial }: { initial: Settings }) {
  const [form, setForm] = useState(initial);
  const { busy, error, message, run } = useAction();

  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      run(async () => {
        await api('/admin/settings', form);
        return 'Saved';
      });
    }}>
      <div className={`${card} space-y-5`}>
        <Switch on={form.signups_open} label="Allow new sign-ups" hint="Turn off to stop new accounts."
          onChange={(on) => setForm({ ...form, signups_open: on })} />
        <div className="border-t border-slate-100" />
        <Switch on={form.deals_open} label="Allow new deals" hint="Turn off to pause all new deals."
          onChange={(on) => setForm({ ...form, deals_open: on })} />
      </div>
      <label className={`${card} block`}>
        <span className="font-semibold">Announcement</span>
        <span className="block text-sm text-slate-500">Shown on every page. Leave empty for none.</span>
        <textarea className={`${input} mt-3`} maxLength={300} rows={3} value={form.announcement}
          onChange={(e) => setForm({ ...form, announcement: e.target.value })} />
      </label>
      <Notice error={error} message={message} />
      <button className={`${button} w-full`} disabled={busy}>Save settings</button>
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

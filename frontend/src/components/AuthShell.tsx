import { ShieldCheck } from 'lucide-react';

/** Sign-in pages: the form on a soft background. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-gradient-to-br from-slate-50 via-white to-slate-50 px-4 py-16">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
        {children}
        <p className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-slate-50 py-2 text-xs text-slate-500">
          <ShieldCheck size={14} /> Klip never asks for your M-Pesa PIN
        </p>
      </div>
    </div>
  );
}

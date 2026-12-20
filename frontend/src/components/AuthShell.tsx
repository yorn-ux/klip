import { ShieldCheck } from 'lucide-react';

/** Sign-in pages: the logo, then the form on a soft background. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 text-2xl font-bold text-white shadow-md">K</span>
          <p className="text-sm text-slate-500">Safe deals, paid through M-Pesa</p>
        </div>
        <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
          {children}
          <p className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-slate-50 py-2 text-xs text-slate-500">
            <ShieldCheck size={14} /> Klip never asks for your M-Pesa PIN
          </p>
        </div>
      </div>
    </div>
  );
}

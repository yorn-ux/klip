/** Sign-in pages: just the form. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-sm px-4 py-12">
      {children}
      <p className="mt-4 text-center text-sm text-slate-500">Klip never asks for your M-Pesa PIN.</p>
    </div>
  );
}

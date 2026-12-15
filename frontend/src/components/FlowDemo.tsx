import { Lock, Store, User } from 'lucide-react';

/** Money moving from buyer to Klip to seller. */
export default function FlowDemo() {
  const node = 'flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700';
  return (
    <figure className="max-w-sm">
      <div className="relative flex justify-between" aria-hidden="true">
        <div className="absolute inset-x-6 top-6 border-t border-dashed border-slate-300" />
        <span className="coin absolute top-[18px] h-3 w-3 -translate-x-1/2 rounded-full bg-accent" style={{ marginInline: '1.5rem', width: '0.75rem' }} />
        <span className={`${node} relative`}><User size={20} /></span>
        <span className={`${node} relative`}><Lock size={20} /></span>
        <span className={`${node} relative`}><Store size={20} /></span>
      </div>
      <figcaption className="mt-2 flex justify-between text-sm text-slate-500">
        <span>Buyer pays</span><span>Klip holds</span><span>Seller paid</span>
      </figcaption>
    </figure>
  );
}

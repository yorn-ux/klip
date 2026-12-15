const STAGES = [
  'The buyer pays KES 15,000 by M-Pesa.',
  'Klip holds it. The seller can see it is there.',
  'The seller delivers the laptop.',
  'The buyer confirms, and the seller is paid.',
];

function Node({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="relative z-10 flex w-20 flex-col items-center gap-2">
      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-deep">
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-none stroke-current" strokeWidth="1.6" aria-hidden="true">
          {children}
        </svg>
      </div>
      <span className="text-sm text-white/80">{label}</span>
    </div>
  );
}

/** An example deal playing on a loop. */
export default function FlowDemo() {
  return (
    <figure className="rounded-3xl border border-white/15 bg-white/5 p-6 text-white backdrop-blur-sm">
      <figcaption className="mb-6 text-sm text-white/70">Example: buying a used laptop from a stranger</figcaption>
      <div className="relative flex justify-between">
        <div className="absolute left-10 right-10 top-8">
          <div className="border-t-2 border-dashed border-white/20" />
          <div className="parcel absolute z-20 -top-9 -translate-x-1/2 rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-ink">
            Laptop
          </div>
          <div className="coin absolute z-20 -top-3.5 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white shadow-lg shadow-accent/50">
            KES
          </div>
        </div>
        <Node label="Buyer"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 15-5 16 0" /></Node>
        <Node label="Klip"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></Node>
        <Node label="Seller"><path d="M4 10h16v10H4zM3 10l2-6h14l2 6M10 20v-5h4v5" /></Node>
      </div>
      <div className="relative mt-6 h-14" aria-hidden="true">
        {STAGES.map((text, i) => (
          <p key={text} className="stage absolute inset-x-0 text-center text-lg font-medium"
            style={{ animationDelay: `${i * 3}s` }}>
            {text}
          </p>
        ))}
      </div>
      <p className="sr-only">{STAGES.join(' ')}</p>
    </figure>
  );
}

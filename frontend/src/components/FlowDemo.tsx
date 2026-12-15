/** Money moving from buyer to Klip to seller: the only animation on the site. */
export default function FlowDemo() {
  return (
    <figure className="mx-auto mt-10 max-w-xs">
      <div className="relative h-4" aria-hidden="true">
        <div className="absolute inset-x-1 top-2 border-t border-line" />
        {['left-0', 'left-1/2 -translate-x-1/2', 'right-0'].map((position) => (
          <span key={position} className={`absolute top-1 h-2 w-2 rounded-full bg-ink ${position}`} />
        ))}
        <span className="coin absolute top-0 h-4 w-4 -translate-x-1/2 rounded-full bg-accent" />
      </div>
      <figcaption className="mt-2 flex justify-between text-sm text-slate-600">
        <span>Buyer</span><span>Klip holds</span><span>Seller</span>
      </figcaption>
    </figure>
  );
}

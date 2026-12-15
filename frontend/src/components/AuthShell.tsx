import Guilloche from './Guilloche';

const POINTS = [
  'Money is released only by the buyer, or by a dispute decision.',
  'Payments are confirmed with Safaricom.',
  'Klip never asks for your M-Pesa PIN.',
];

/** Sign-in pages: the form over the moving background. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[80vh] items-center overflow-hidden bg-ink px-4 py-12">
      <Guilloche />
      <div className="relative mx-auto grid w-full max-w-4xl gap-10 md:grid-cols-2 md:items-center">
        <div>{children}</div>
        <ul className="space-y-4 text-white/85">
          {POINTS.map((point) => (
            <li key={point} className="flex gap-3">
              <span aria-hidden="true" className="text-gold">✓</span>
              {point}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

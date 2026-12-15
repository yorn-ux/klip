import Legal from '@/components/Legal';

export const metadata = { title: 'Dispute rules | Klip' };

export default function Disputes() {
  return (
    <Legal title="Dispute rules" sections={[
      ['When you can open one', 'After the money has been paid in and before it is released. Either the buyer or the seller can do it. Once a buyer releases the money, it cannot be disputed in Klip or taken back.'],
      ['What happens to the money', 'It stays held. Neither side can move it until a decision is made.'],
      ['What to send', 'Add messages on the deal page: links to photos or videos, delivery or tracking numbers, and what was agreed outside Klip. Both sides and the Klip team can read them.'],
      ['How we decide', 'We compare what was delivered with the terms written on the deal, together with the evidence both sides added. Clear terms make this much easier. The result is either payment to the seller or a refund to the buyer, with the reason shown to both.'],
      ['Keep your proof', 'Photograph items before sending them, keep courier receipts, and agree in writing what condition counts as acceptable.'],
    ]} />
  );
}

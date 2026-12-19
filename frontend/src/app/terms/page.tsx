import Legal from '@/components/Legal';

export const metadata = { title: 'Terms of use | Klip' };

export default function Terms() {
  return (
    <Legal title="Terms of use" sections={[
      ['What Klip does', 'Klip holds a buyer’s payment while a seller delivers. We are not the buyer or the seller, and we do not guarantee the quality, safety or legality of what is traded. Klip is not a bank, and money held does not earn interest.'],
      ['Your account', 'You must be at least 18, give your real name and keep your password private. You are responsible for what happens under your account.'],
      ['The deal', 'The terms written on a deal are what delivery is judged against. Both sides should read them before accepting and before paying.'],
      ['Money', 'The buyer pays by M-Pesa. The fee is shown on the deal before anyone pays and is taken from the seller’s amount. Payments to sellers and refunds to buyers are sent by our team by M-Pesa. A release cannot be reversed. If the buyer says nothing for 3 days after the seller marks a deal delivered, the money is released to the seller; the buyer can open a dispute before then.'],
      ['Disputes', 'Either side can open a dispute before release. You agree that Klip may decide, from the deal terms and the evidence, whether to pay the seller or refund the buyer. This does not remove your rights under Kenyan law.'],
      ['Not allowed', 'Illegal goods or services, stolen property, fraud, money laundering, and using Klip to move money without a real deal. We may block accounts and report suspected crimes.'],
    ]} />
  );
}

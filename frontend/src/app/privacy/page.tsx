import Legal from '@/components/Legal';

export const metadata = { title: 'Privacy | Klip' };

export default function Privacy() {
  return (
    <Legal title="Privacy" sections={[
      ['What we collect', 'Your name, email, M-Pesa phone numbers, the deals you create or join, the messages you add to them and payment records. Your password is stored only as a one-way hash.'],
      ['Why', 'To run your deals, move money correctly, settle disputes, prevent fraud and meet legal duties.'],
      ['Who sees it', 'The other person on a deal sees your email, the terms, messages and history. The Klip team sees what it needs to pay people and settle disputes. Safaricom processes payments, and our hosting, database and email providers process data for us. Some of them are outside Kenya. We do not sell your data.'],
      ['How long', 'Deal and payment records are kept as long as the law requires.'],
      ['Your rights', 'Under Kenya’s Data Protection Act, 2019, you can ask to see, correct or delete your data, or object to how it is used. You can also complain to the Office of the Data Protection Commissioner.'],
    ]} />
  );
}

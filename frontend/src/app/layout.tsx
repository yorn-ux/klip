import type { Metadata } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import Announcement from '@/components/Announcement';
import Footer from '@/components/Footer';
import Nav from './nav';
import './globals.css';

export const metadata: Metadata = {
  title: 'Klip | Escrow for safe deals in Kenya',
  description: 'Klip holds the M-Pesa payment until the seller delivers, so two strangers can do business safely.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <Nav />
        <Announcement />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}

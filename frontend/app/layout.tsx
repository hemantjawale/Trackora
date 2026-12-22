import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Suspense } from 'react';
import { AiChatWidget } from '@/components/ai-chat-widget';
import { Footer } from '@/components/footer';
import { Navbar } from '@/components/navbar';
import { Providers } from '@/components/providers';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Trackora — Multi-Tenant Courier Tracking SaaS',
  description:
    'Real-time multi-tenant courier shipment management, hub route optimization, and live package tracking.',
  icons: {
    icon: '/favico.png',
    shortcut: '/favico.png',
    apple: '/favico.png',
  },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col bg-background text-foreground">
        <Providers>
          <Suspense fallback={<header className="h-16 border-b bg-background/85" />}>
            <Navbar />
          </Suspense>
          <main className="flex-1">{children}</main>
          <Footer />
          <Suspense fallback={null}>
            <AiChatWidget />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}

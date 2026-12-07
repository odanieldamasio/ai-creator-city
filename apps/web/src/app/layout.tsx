import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { messages } from '@/i18n/messages';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: messages.app.name,
};

// The interface language is Brazilian Portuguese (spec FR-042).
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

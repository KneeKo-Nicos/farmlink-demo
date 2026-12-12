import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'FarmLink — Local Food, Brighter Future',
  description: 'A farm-to-hub interactive prototype by ENGTREP Group 8.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
};

export const viewport: Viewport = { themeColor: '#173e2c' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-PH"><body>{children}</body></html>;
}

import type { Metadata, Viewport } from 'next';
import { Cairo, Rajdhani } from 'next/font/google';

import { getI18n } from '@/lib/i18n/server';

import './globals.css';

const cairo = Cairo({ subsets: ['arabic', 'latin'], weight: ['400', '600', '700', '800'], variable: '--font-cairo', display: 'swap' });
const rajdhani = Rajdhani({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-rajdhani', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: `${t.app.console} · ${t.app.name}`, template: `%s · ${t.app.name}` },
    robots: { index: false, follow: false },
    icons: { icon: '/brand/app-icon.jpg' },
  };
}

export const viewport: Viewport = { themeColor: '#09090F', colorScheme: 'dark' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir } = await getI18n();
  return (
    <html lang={locale} dir={dir} className={`${cairo.variable} ${rajdhani.variable}`}>
      <body className="backdrop-glow">{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from 'next';
import { Figtree } from 'next/font/google';
import { Notificaciones } from '@/compartido/interfaz/notificaciones';
import { SCRIPT_DEL_TEMA } from '@/compartido/interfaz/tema';
import './globals.css';

/** Antes de pintar: en escritorio la pantalla inicial es la semana (CALENDARIO.md §9). */
const SCRIPT_DE_INICIO = `if(location.pathname==='/'&&matchMedia('(min-width:1024px)').matches)location.replace('/calendario')`;

const figtree = Figtree({
  subsets: ['latin', 'latin-ext'],
  variable: '--fuente-figtree',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Calendario', template: '%s · Calendario' },
  description: 'Todo lo que tiene fecha, en un solo lugar.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f8f9' },
    { media: '(prefers-color-scheme: dark)', color: '#121417' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={figtree.variable} suppressHydrationWarning>
      <head>
        {/* Aplica el tema elegido antes de pintar, para que no parpadee */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DEL_TEMA }} />
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DE_INICIO }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Notificaciones />
      </body>
    </html>
  );
}

import { IBM_Plex_Mono, Inter, Libre_Baskerville } from 'next/font/google';
import Script from 'next/script';
import bannerOg from '@/assets/images/banner_og.jpeg';
import { DEFAULT_PALETTE, THEME_INIT_SCRIPT } from '@/lib/theme';
import { INSTALL_PROMPT_CAPTURE_SCRIPT } from '@/lib/pwaInstall';
import InstantTooltip from '@/components/InstantTooltip';
import './globals.css';
import './foundation-tokens.css';
import './theme-tokens.css';
import './dashboard-bento.css';
import './design-system.css';

const GA_MEASUREMENT_ID = 'G-P5YTWPHMFR';
const SITE_URL = 'https://vertice.apps.webtech.network/';

const display = Libre_Baskerville({
  subsets: ['latin'],
  variable: '--font-display',
  weight: 'variable',
  style: ['normal', 'italic'],
});

const body = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  weight: 'variable',
});

const metadataFont = IBM_Plex_Mono({
  subsets: ['latin'],
  variable: '--font-metadata',
  weight: ['400', '500'],
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Vértice',
  description:
    'Organização pessoal e acadêmica, com o Canvas LMS como uma integração opcional',
  openGraph: {
    title: 'Vértice',
    description:
      'Um único painel com as informações relevantes para facilitar o acompanhamento da sua rotina acadêmica.',
    url: SITE_URL,
    siteName: 'Vértice | WebTech Network',
    images: [
      { url: bannerOg.src, width: bannerOg.width, height: bannerOg.height },
    ],
    locale: 'pt_BR',
    type: 'website',
  },
  // "Add to Home Screen" on iOS Safari — that browser never fires
  // beforeinstallprompt (see pwaInstall.js), so this + src/app/apple-icon.png
  // is the only PWA affordance it gets; the manifest.js icons/display below
  // are what Chrome/Edge/Android use instead.
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Vértice' },
};

// Explicit now (rather than relying on Next's implicit default) so
// themeColor can be added — width/initialScale are repeated here
// deliberately, since declaring this export at all replaces the default
// `width=device-width, initial-scale=1` Next.js otherwise injects, and that
// default is what keeps every page responsive on a phone.
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#173a60', // --brand, same as manifest.js
};

export default function RootLayout({ children }) {
  return (
    // O script de aparência pode trocar data-theme e data-palette antes da hidratação.
    <html
      lang="pt-BR"
      data-palette={DEFAULT_PALETTE}
      className={`${display.variable} ${body.variable} ${metadataFont.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_INIT_SCRIPT}
        </Script>
        {/* Attaches a beforeinstallprompt listener before this app's own JS
            hydrates — Chrome can fire that event as soon as it evaluates
            installability, which can happen before a React effect would be
            live to catch it. Stashes on window; pwaInstall.js's
            claimStashedPrompt() (called from ServiceWorkerRegistration.jsx)
            picks it up once the app is actually running. */}
        <Script id="install-prompt-capture" strategy="beforeInteractive">
          {INSTALL_PROMPT_CAPTURE_SCRIPT}
        </Script>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>
        {children}
        {/* Tooltips imediatos para todo elemento com `title` — ver InstantTooltip.jsx. */}
        <InstantTooltip />
      </body>
    </html>
  );
}

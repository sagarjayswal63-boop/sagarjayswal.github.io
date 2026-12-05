import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import { site, asset } from '@/lib/site';
const pageTitle = `${site.name} | ${site.title}`;
const socialDescription = 'PLC, HMI, robotics and machine-vision troubleshooting and commissioning. Toronto, ON.';
const socialImage = `${site.url}assets/images/sagar-jayswal-social-preview-v4.jpg`;
export const metadata: Metadata = {
  metadataBase: new URL(site.url), title: pageTitle, description: site.description,
  alternates: { canonical: site.url }, icons: { icon: asset('assets/images/favicon.svg') },
  openGraph: { type: 'website', title: pageTitle, description: socialDescription, url: site.url, images: [{ url: socialImage, width: 1200, height: 630, type: 'image/jpeg', alt: `${site.name}, ${site.title}` }] },
  twitter: { card: 'summary_large_image', title: pageTitle, description: socialDescription, images: [socialImage] },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f7f7f5' }, { media: '(prefers-color-scheme: dark)', color: '#111113' }] };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const person = { '@context': 'https://schema.org', '@type': 'Person', name: site.name, jobTitle: site.title, url: site.url, email: `mailto:${site.email}`, worksFor: { '@type': 'Organization', name: 'Axiom Group Inc.' }, address: { '@type': 'PostalAddress', addressLocality: 'Scarborough', addressRegion: 'ON', addressCountry: 'CA' }, sameAs: [site.linkedin] };
  return <html lang="en"><head><link rel="preload" href={asset('assets/fonts/space-grotesk.woff2')} as="font" type="font/woff2" crossOrigin="anonymous" /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, '\\u003c') }} /></head><body><a className="skip-link" href="#main">Skip to content</a>{children}<Script src="https://www.googletagmanager.com/gtag/js?id=G-KVPM9TKRYQ" strategy="afterInteractive" /><Script id="analytics" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','G-KVPM9TKRYQ');`}</Script></body></html>;
}

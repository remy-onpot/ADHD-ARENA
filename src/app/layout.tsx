import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
});

// ============================================
// Metadata Configuration
// ============================================

export const metadata: Metadata = {
  metadataBase: new URL('https://adhd-learning-arena.vercel.app'),
  title: 'ADHD Learning Arena | Multi-Agent AI Study Tool',
  description: 'An interactive multi-agent AI study tool designed for ADHD learners. Engage with AI agents, capture knowledge, and learn effectively.',
  keywords: ['ADHD', 'learning', 'AI', 'study tool', 'multi-agent', 'education', 'productivity'],
  authors: [{ name: 'ADHD Learning Arena' }],
  creator: 'ADHD Learning Arena',
  publisher: 'ADHD Learning Arena',
  robots: 'index, follow',
  
  // Open Graph
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://adhd-learning-arena.vercel.app',
    siteName: 'ADHD Learning Arena',
    title: 'ADHD Learning Arena | Multi-Agent AI Study Tool',
    description: 'An interactive multi-agent AI study tool designed for ADHD learners.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'ADHD Learning Arena',
      },
    ],
  },

  // Twitter
  twitter: {
    card: 'summary_large_image',
    title: 'ADHD Learning Arena | Multi-Agent AI Study Tool',
    description: 'An interactive multi-agent AI study tool designed for ADHD learners.',
    images: ['/og-image.png'],
    creator: '@adhdlearning',
  },

  // Icons
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
  },

  // Manifest
  manifest: '/manifest.json',
};

// ============================================
// Viewport Configuration
// ============================================

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0a0a0f',
  colorScheme: 'dark',
};

// ============================================
// Root Layout Component
// ============================================

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetBrainsMono.variable} dark`}
      data-scroll-behavior="smooth"
    >
      <body className="font-sans antialiased min-h-screen bg-slate-950 text-slate-200">
        {children}
      </body>
    </html>
  );
}

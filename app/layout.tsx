import type { Metadata } from 'next'
import { Geist, Geist_Mono, JetBrains_Mono } from 'next/font/google'
import Link from 'next/link'
import './globals.css'

const geistSans    = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono    = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })
const jetbrainsMono = JetBrains_Mono({ variable: '--font-jetbrains', subsets: ['latin'], weight: ['400', '500', '600', '700'] })

export const metadata: Metadata = {
  title: 'WatchOver — Phishing Email Analyzer',
  description: 'Open-source phishing email analysis for SOC analysts. Upload a suspicious email and get a verdict in seconds.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen antialiased flex flex-col" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
        {/* Nav */}
        <nav className="sticky top-0 z-50" style={{ borderBottom: '1px solid var(--border)', background: 'rgba(8,13,24,0.85)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' }}>
          <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #06b6d4 0%, #0284c7 100%)', boxShadow: '0 0 12px rgba(6,182,212,0.4)' }}>
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                    d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
              </div>
              <span className="font-semibold text-sm tracking-tight" style={{ color: 'var(--text-primary)' }}>WatchOver</span>
            </Link>

            <div className="flex items-center gap-1">
              {[
                { href: '/',         label: 'Analyze' },
                { href: '/history',  label: 'History' },
                { href: '/settings', label: 'Settings' },
              ].map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="px-3 py-1.5 rounded-md text-sm transition-colors"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </nav>

        {/* Main */}
        <main className="flex-1">{children}</main>

        {/* Footer */}
        <footer style={{ borderTop: '1px solid var(--border)' }} className="py-6">
          <div className="max-w-5xl mx-auto px-6 flex items-center justify-between">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>WatchOver · open-source phishing analysis</span>
            <div className="flex items-center gap-4">
              <a href="https://github.com/S2K7x/WatchOver" target="_blank" rel="noopener noreferrer"
                className="text-xs transition-colors hover:text-slate-300" style={{ color: 'var(--text-muted)' }}>
                GitHub
              </a>
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>v0.1.0</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}

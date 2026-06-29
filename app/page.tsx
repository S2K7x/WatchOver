import Link from 'next/link'
import UploadZone from '@/components/UploadZone'

const MODULES = [
  { icon: '⬡', name: 'Header Parser',   desc: 'Sender analysis, display-name spoofing, routing chain inspection' },
  { icon: '⬡', name: 'Auth Checker',    desc: 'SPF · DKIM · DMARC alignment — pass, softfail, and none detection' },
  { icon: '⬡', name: 'Content Scanner', desc: 'Urgency language, financial manipulation, tone anomalies' },
  { icon: '⬡', name: 'URL Analysis',    desc: 'URLhaus + VirusTotal reputation on extracted links' },
  { icon: '⬡', name: 'File Analysis',   desc: 'SHA-256 against CIRCL hashlookup + VirusTotal for attachments' },
  { icon: '⬡', name: 'OSINT Module',    desc: 'EmailRep · domain age via WHOIS · AbuseIPDB on routing IPs' },
]

const PROVIDERS = ['Claude', 'OpenAI', 'Gemini', 'OpenRouter', 'Ollama']

export default function HomePage() {
  return (
    <div className="relative max-w-5xl mx-auto px-6 py-16 space-y-20 overflow-hidden">
      {/* Ambient orbs */}
      <div className="orb w-96 h-96 top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-30"
        style={{ background: 'radial-gradient(circle, rgba(6,182,212,0.4) 0%, transparent 70%)' }} />
      <div className="orb w-64 h-64 top-32 right-0 opacity-15"
        style={{ background: 'radial-gradient(circle, rgba(139,92,246,0.5) 0%, transparent 70%)' }} />

      {/* Hero */}
      <section className="relative text-center space-y-6 z-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono"
          style={{ background: 'var(--accent-dim)', border: '1px solid rgba(34,211,238,0.25)', color: 'var(--accent)' }}>
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: 'var(--accent)' }} />
          SOC Phishing Analysis Tool
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold leading-tight tracking-tight" style={{ color: 'var(--text-primary)' }}>
          Upload a suspicious email.
          <br />
          <span style={{ background: 'linear-gradient(90deg, #22d3ee, #60a5fa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Get a verdict in seconds.
          </span>
        </h1>

        <p className="text-lg max-w-2xl mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          WatchOver runs your email through 6 detection modules and an AI verdict engine —
          the same logic used in enterprise tools like Sublime Security, built open-source.
        </p>
      </section>

      {/* Upload zone */}
      <section className="relative z-10 space-y-4">
        <UploadZone />
        <p className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          Nothing is stored. Analysis runs per-request, results are ephemeral.
          {' '}
          <Link href="/settings" className="transition-colors hover:underline" style={{ color: 'var(--accent)' }}>
            Configure API keys →
          </Link>
        </p>
      </section>

      {/* Two-layer detection */}
      <section className="relative z-10 space-y-6">
        <div className="text-center space-y-1">
          <h2 className="font-semibold text-lg" style={{ color: 'var(--text-primary)' }}>Two-layer detection</h2>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Deterministic rules + AI correlation</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MODULES.map((m, i) => (
            <div key={m.name}
              className="glass glass-hover p-4 space-y-2 transition-all duration-200 animate-in slide-up"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-base font-mono" style={{ color: 'var(--accent)' }}>{m.icon}</span>
                <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{m.name}</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>{m.desc}</p>
            </div>
          ))}
        </div>

        {/* Layer 2 — AI */}
        <div className="glass p-5 text-center space-y-2" style={{ borderColor: 'rgba(34,211,238,0.15)' }}>
          <div className="flex items-center justify-center gap-2 mb-1">
            <svg className="w-4 h-4" style={{ color: 'var(--accent)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>Layer 2 — AI Verdict Engine</p>
          </div>
          <p className="text-xs max-w-lg mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            All module signals are passed to an LLM that cross-correlates them, cites specific evidence,
            and produces a risk verdict with actionable SOC recommendations.
          </p>
          <div className="flex items-center justify-center flex-wrap gap-1.5 pt-1">
            {PROVIDERS.map(p => (
              <span key={p} className="text-xs font-mono px-2 py-0.5 rounded"
                style={{ background: 'rgba(255,255,255,0.04)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy note */}
      <section className="relative z-10">
        <div className="glass p-5 flex gap-4" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)' }}>
            <svg className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>
          <div className="space-y-1">
            <p className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>Privacy-first design</p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              API keys are stored in your browser only. The full email body is never sent to external services —
              only extracted URLs, hashes, and domain names are checked. Use Ollama for 100% local analysis.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

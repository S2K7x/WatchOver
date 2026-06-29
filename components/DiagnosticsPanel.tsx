'use client'

import { useState } from 'react'
import { getAllKeys } from '@/lib/storage'

interface ProbeResult {
  name: string
  status: 'ok' | 'error' | 'skipped' | 'timeout'
  latencyMs?: number
  detail?: string
  hint?: string
}

const STATUS_CONFIG = {
  ok:      { label: 'OK',      dot: 'var(--safe)', text: 'var(--safe)',          bg: 'var(--safe-dim)',  border: 'var(--safe-border)' },
  error:   { label: 'ERROR',   dot: 'var(--crit)', text: 'var(--crit)',          bg: 'var(--crit-dim)',  border: 'var(--crit-border)' },
  timeout: { label: 'TIMEOUT', dot: 'var(--warn)', text: 'var(--warn)',          bg: 'var(--warn-dim)',  border: 'var(--warn-border)' },
  skipped: { label: 'SKIPPED', dot: 'var(--text-muted)', text: 'var(--text-muted)', bg: 'rgba(255,255,255,0.02)', border: 'var(--border)' },
}

function LatencyBadge({ ms }: { ms: number }) {
  const color = ms < 300 ? 'var(--safe)' : ms < 1000 ? 'var(--warn)' : 'var(--high)'
  return (
    <span className="text-xs font-data ml-auto flex-shrink-0" style={{ color }}>
      {ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`}
    </span>
  )
}

function ProbeRow({ result }: { result: ProbeResult }) {
  const cfg = STATUS_CONFIG[result.status]
  const [showHint, setShowHint] = useState(false)

  return (
    <div className="rounded-lg overflow-hidden" style={{ border: `1px solid ${cfg.border}`, background: cfg.bg }}>
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Status dot */}
        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: cfg.dot,
          boxShadow: result.status === 'ok' ? `0 0 6px ${cfg.dot}` : 'none' }} />

        {/* Name */}
        <span className="text-sm font-medium flex-1 min-w-0" style={{ color: 'var(--text-primary)' }}>
          {result.name}
        </span>

        {/* Status badge */}
        <span className="text-xs font-mono px-1.5 py-0.5 rounded" style={{ color: cfg.text, background: 'rgba(0,0,0,0.2)' }}>
          {cfg.label}
        </span>

        {/* Latency */}
        {result.latencyMs !== undefined && <LatencyBadge ms={result.latencyMs} />}
      </div>

      {/* Detail + hint */}
      {(result.detail || result.hint) && (
        <div className="px-4 pb-3 space-y-1" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          {result.detail && (
            <p className="text-xs font-data break-all" style={{ color: 'var(--text-muted)' }}>{result.detail}</p>
          )}
          {result.hint && (
            <p className="text-xs flex items-center gap-1" style={{ color: 'var(--warn)' }}>
              <span>⚑</span>
              {result.hint}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function SkeletonRow() {
  return (
    <div className="rounded-lg px-4 py-3 flex items-center gap-3 animate-pulse"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: 'rgba(255,255,255,0.1)' }} />
      <span className="h-3 rounded flex-1" style={{ background: 'rgba(255,255,255,0.06)' }} />
      <span className="h-3 w-12 rounded" style={{ background: 'rgba(255,255,255,0.04)' }} />
    </div>
  )
}

export default function DiagnosticsPanel() {
  const [results, setResults]   = useState<ProbeResult[] | null>(null)
  const [running, setRunning]   = useState(false)
  const [runAt,   setRunAt]     = useState<Date | null>(null)
  const [error,   setError]     = useState<string | null>(null)

  const run = async () => {
    setRunning(true)
    setResults(null)
    setError(null)

    try {
      const keys = getAllKeys()
      const res  = await fetch('/api/diagnostics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          virustotal:  keys.virustotal,
          abuseipdb:   keys.abuseipdb,
          ai_provider: keys.ai_provider,
          ai_key:      keys.ai_key,
          ai_model:    keys.ai_model,
          ollama_url:  keys.ollama_url,
        }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setResults(data.results)
      setRunAt(new Date())
    } catch (e) {
      setError(String(e))
    } finally {
      setRunning(false)
    }
  }

  // Summary counters
  const ok      = results?.filter(r => r.status === 'ok').length      ?? 0
  const errors  = results?.filter(r => r.status === 'error' || r.status === 'timeout').length ?? 0
  const skipped = results?.filter(r => r.status === 'skipped').length  ?? 0

  return (
    <div className="space-y-4">
      {/* Header row */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>API Diagnostics</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Test la connectivité et la validité des clés pour chaque service tiers
          </p>
        </div>

        <button
          onClick={run}
          disabled={running}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all flex-shrink-0"
          style={{
            background: running ? 'rgba(34,211,238,0.06)' : 'rgba(34,211,238,0.1)',
            border: '1px solid rgba(34,211,238,0.25)',
            color: running ? 'rgba(34,211,238,0.5)' : 'var(--accent)',
            cursor: running ? 'not-allowed' : 'pointer',
          }}
        >
          {running ? (
            <>
              <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"/>
              </svg>
              En cours…
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
              </svg>
              Lancer les tests
            </>
          )}
        </button>
      </div>

      {/* Summary bar (shown after run) */}
      {results && (
        <div className="flex items-center gap-4 px-3 py-2 rounded-lg text-xs"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
          <span style={{ color: 'var(--text-muted)' }}>
            {runAt?.toLocaleTimeString()}
          </span>
          <span className="flex items-center gap-1.5" style={{ color: 'var(--safe)' }}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--safe)' }} />
            {ok} OK
          </span>
          {errors > 0 && (
            <span className="flex items-center gap-1.5" style={{ color: 'var(--crit)' }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--crit)' }} />
              {errors} erreur{errors > 1 ? 's' : ''}
            </span>
          )}
          {skipped > 0 && (
            <span style={{ color: 'var(--text-muted)' }}>{skipped} ignoré{skipped > 1 ? 's' : ''}</span>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg px-4 py-3 text-sm" style={{ background: 'var(--crit-dim)', border: '1px solid var(--crit-border)', color: 'var(--crit)' }}>
          Échec de la requête : {error}
        </div>
      )}

      {/* Skeleton while loading */}
      {running && (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)}
        </div>
      )}

      {/* Results */}
      {results && !running && (
        <div className="space-y-2">
          {results.map((r, i) => <ProbeRow key={i} result={r} />)}
        </div>
      )}

      {/* Initial state hint */}
      {!results && !running && !error && (
        <div className="rounded-lg px-4 py-6 text-center" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)' }}>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Cliquez sur <span style={{ color: 'var(--accent)' }}>Lancer les tests</span> pour vérifier chaque service
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)', opacity: 0.6 }}>
            Les clés API sont lues depuis votre localStorage — elles ne quittent pas votre navigateur
          </p>
        </div>
      )}
    </div>
  )
}

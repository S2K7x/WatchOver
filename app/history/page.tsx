'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { getHistory, removeFromHistory, clearHistory, type HistoryEntry } from '@/lib/history'

const verdictColor: Record<string, string> = {
  LOW:      'var(--safe)',
  MEDIUM:   'var(--warn)',
  HIGH:     'var(--high)',
  CRITICAL: 'var(--crit)',
}
const verdictBorder: Record<string, string> = {
  LOW:      'var(--safe-border)',
  MEDIUM:   'var(--warn-border)',
  HIGH:     'var(--high-border)',
  CRITICAL: 'var(--crit-border)',
}
const verdictDim: Record<string, string> = {
  LOW:      'var(--safe-dim)',
  MEDIUM:   'var(--warn-dim)',
  HIGH:     'var(--high-dim)',
  CRITICAL: 'var(--crit-dim)',
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function loadResultIntoSession(entry: HistoryEntry): void {
  const fakeB64 = btoa(`history:${entry.id}`)
  sessionStorage.setItem('wov_pending_file_b64', fakeB64)
  sessionStorage.setItem('wov_pending_file_name', entry.filename)
  sessionStorage.setItem('wov_pending_keys', '{}')
  const result = {
    id: entry.id,
    timestamp: entry.savedAt,
    email: { ...entry.emailMeta, body: entry.emailMeta.bodyExcerpt, bodyHtml: undefined, attachments: entry.emailMeta.attachments },
    modules: entry.modules,
    score: entry.score,
    verdict: entry.verdict,
    ai: entry.ai,
  }
  sessionStorage.setItem('wov_cached_result', JSON.stringify(result))
  sessionStorage.setItem('wov_cached_file_b64', fakeB64)
  window.location.href = '/analyze'
}

export default function HistoryPage() {
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [loaded,  setLoaded]  = useState(false)

  useEffect(() => { setEntries(getHistory()); setLoaded(true) }, [])

  const handleDelete   = (id: string) => { removeFromHistory(id); setEntries(prev => prev.filter(e => e.id !== id)) }
  const handleClearAll = () => { clearHistory(); setEntries([]) }

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Analysis History</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Last {entries.length} {entries.length === 1 ? 'analysis' : 'analyses'} stored locally in your browser
          </p>
        </div>
        {entries.length > 0 && (
          <button
            onClick={handleClearAll}
            className="text-xs px-3 py-1.5 rounded-lg transition-colors"
            style={{ border: '1px solid var(--border)', color: 'var(--text-muted)' }}
            onMouseEnter={e => { Object.assign((e.currentTarget as HTMLButtonElement).style, { color: 'var(--crit)', borderColor: 'var(--crit-border)' }) }}
            onMouseLeave={e => { Object.assign((e.currentTarget as HTMLButtonElement).style, { color: 'var(--text-muted)', borderColor: 'var(--border)' }) }}
          >
            Clear all
          </button>
        )}
      </div>

      {!loaded ? null : entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
          <div className="w-14 h-14 rounded-full flex items-center justify-center"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
            <svg className="w-6 h-6" style={{ color: 'var(--text-muted)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>No analyses yet</p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>Completed analyses will appear here automatically</p>
          </div>
          <Link href="/" className="mt-2 px-4 py-2 rounded-lg text-sm font-medium text-white transition-colors"
            style={{ background: 'linear-gradient(135deg,#06b6d4,#0284c7)' }}>
            Analyze an email
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry, i) => {
            const vc  = verdictColor[entry.verdict]  ?? 'var(--text-muted)'
            const vb  = verdictBorder[entry.verdict] ?? 'var(--border)'
            const vd  = verdictDim[entry.verdict]    ?? 'transparent'

            return (
              <div
                key={entry.id}
                className="rounded-xl overflow-hidden animate-in slide-up"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  animationDelay: `${i * 50}ms`,
                }}
              >
                <div className="p-5 flex items-start gap-5">
                  {/* Score badge */}
                  <div className="flex-shrink-0 flex flex-col items-center gap-0.5 pt-0.5">
                    <span className="text-2xl font-bold font-data" style={{ color: vc }}>{entry.score}</span>
                    <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>/100</span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-xs px-2 py-0.5 rounded-md font-mono uppercase tracking-wide"
                        style={{ background: vd, color: vc, border: `1px solid ${vb}` }}
                      >
                        {entry.verdict}
                      </span>
                      <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>{entry.filename}</span>
                      <span className="text-xs ml-auto" style={{ color: 'var(--text-muted)' }}>{formatDate(entry.savedAt)}</span>
                    </div>

                    <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                      {entry.subject || '(no subject)'}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>{entry.from}</p>

                    {entry.ai?.summary && (
                      <p className="text-xs mt-1.5 leading-relaxed line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                        {entry.ai.summary}
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions bar */}
                <div className="px-5 py-2.5 flex items-center gap-3"
                  style={{ borderTop: '1px solid var(--border)', background: 'rgba(255,255,255,0.01)' }}>
                  <button
                    onClick={() => loadResultIntoSession(entry)}
                    className="flex items-center gap-1.5 text-xs font-medium transition-colors"
                    style={{ color: 'var(--accent)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '0.8' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '1' }}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    View report
                  </button>

                  <span style={{ color: 'var(--border)', margin: '0 2px' }}>·</span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{entry.modules.length} modules</span>

                  {entry.ai && (
                    <>
                      <span style={{ color: 'var(--border)', margin: '0 2px' }}>·</span>
                      <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                        <svg className="w-3 h-3" style={{ color: 'var(--accent)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        AI {entry.ai.confidence}%
                      </span>
                    </>
                  )}

                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="ml-auto transition-colors"
                    title="Delete"
                    style={{ color: 'var(--text-muted)' }}
                    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--crit)' }}
                    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)' }}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {entries.length > 0 && (
        <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
          Stored in your browser's localStorage only — never sent to any server. Maximum 5 entries.
        </p>
      )}
    </div>
  )
}

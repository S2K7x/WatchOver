'use client'

import { useEffect, useRef, useState } from 'react'
import type { ModuleResult, Signal, VerdictLevel, AIVerdict, AnalysisResult } from '@/types'
import { addToHistory } from '@/lib/history'

const CACHE_KEY = 'wov_cached_result'
const CACHE_FILE_KEY = 'wov_cached_file_b64'

const severityConfig: Record<string, { dot: string; text: string }> = {
  info:     { dot: 'var(--text-muted)',    text: 'var(--text-muted)' },
  low:      { dot: '#a3e635',              text: '#a3e635' },
  medium:   { dot: 'var(--warn)',          text: 'var(--warn)' },
  high:     { dot: 'var(--high)',          text: 'var(--high)' },
  critical: { dot: 'var(--crit)',          text: 'var(--crit)' },
}

const statusBadge: Record<string, { bg: string; color: string; border: string }> = {
  pass:    { bg: 'var(--safe-dim)',  color: 'var(--safe)',          border: 'var(--safe-border)' },
  warn:    { bg: 'var(--warn-dim)',  color: 'var(--warn)',          border: 'var(--warn-border)' },
  fail:    { bg: 'var(--crit-dim)', color: 'var(--crit)',          border: 'var(--crit-border)' },
  skipped: { bg: 'rgba(255,255,255,0.03)', color: 'var(--text-muted)', border: 'var(--border)' },
}

const MODULE_ORDER = ['Header Parser', 'Auth Checker', 'Content Scanner', 'URL Analysis', 'File Analysis', 'OSINT']

function ScanningLoader() {
  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)' }}>
        {/* Animated scan bar */}
        <div className="relative h-0.5 overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
          <div className="absolute inset-y-0 w-1/3 animate-[scan_1.8s_ease-in-out_infinite]"
            style={{ background: 'linear-gradient(90deg, transparent, var(--accent), transparent)' }} />
        </div>

        <div className="p-8 space-y-7">
          {/* Shield icon */}
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="relative w-16 h-16">
              <span className="absolute inset-0 rounded-full border animate-ping" style={{ borderColor: 'rgba(34,211,238,0.3)', animationDuration: '1.5s' }} />
              <span className="absolute inset-2 rounded-full border animate-ping" style={{ borderColor: 'rgba(34,211,238,0.15)', animationDuration: '1.5s', animationDelay: '0.4s' }} />
              <div className="absolute inset-0 rounded-full flex items-center justify-center" style={{ background: 'rgba(34,211,238,0.08)' }}>
                <svg className="w-7 h-7" style={{ color: 'var(--accent)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
              </div>
            </div>
            <div>
              <p className="font-semibold text-lg" style={{ color: 'var(--text-primary)' }}>Analyzing email</p>
              <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>Running detection modules...</p>
            </div>
          </div>

          {/* Module skeleton rows */}
          <div className="space-y-2">
            {MODULE_ORDER.map((name, i) => (
              <div key={name} className="flex items-center gap-3 p-3 rounded-xl"
                style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
                <svg className="w-3.5 h-3.5 flex-shrink-0 animate-spin" style={{ color: 'var(--text-muted)', animationDelay: `${i * 0.2}s`, animationDuration: '1.2s' }}
                  viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                <span className="text-sm" style={{ color: 'var(--text-muted)' }}>{name}</span>
                <div className="ml-auto h-1 w-16 rounded-full overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="h-full w-full animate-[shimmer_2s_ease-in-out_infinite]"
                    style={{
                      background: 'linear-gradient(90deg, var(--bg-elevated) 25%, rgba(255,255,255,0.06) 50%, var(--bg-elevated) 75%)',
                      backgroundSize: '200% 100%',
                      animationDelay: `${i * 0.15}s`,
                    }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function SignalRow({ signal }: { signal: Signal }) {
  const cfg = severityConfig[signal.severity] ?? severityConfig.info
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 border-b last:border-0"
      style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-0.5" style={{ background: cfg.dot }} />
        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{signal.label}</span>
      </div>
      <span className="text-xs text-right font-data flex-shrink-0 max-w-[55%] break-words" style={{ color: cfg.text }}>
        {String(signal.value)}
      </span>
    </div>
  )
}

function ModuleCard({ result, index }: { result: ModuleResult; index: number }) {
  const [expanded, setExpanded] = useState(true)
  const badge = statusBadge[result.status] ?? statusBadge.skipped
  const scoreColor = result.score > 60 ? 'var(--crit)' : result.score > 30 ? 'var(--warn)' : 'var(--safe)'
  const barColor  = result.score > 60 ? 'var(--crit)' : result.score > 30 ? 'var(--warn)' : 'var(--safe)'

  return (
    <div
      className="rounded-xl overflow-hidden animate-in slide-up"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        animationDelay: `${index * 60}ms`,
      }}
    >
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center justify-between p-4 text-left transition-colors"
        style={{ background: 'transparent' }}
        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')}
        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
      >
        <div className="flex items-center gap-3">
          <span
            className="text-xs px-2 py-0.5 rounded-md font-mono uppercase tracking-wide"
            style={{ background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}
          >
            {result.status}
          </span>
          <span className="font-medium text-sm" style={{ color: 'var(--text-primary)' }}>{result.module}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-baseline gap-0.5">
            <span className="text-sm font-bold font-data" style={{ color: scoreColor }}>{result.score}</span>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>/100</span>
          </div>
          <svg
            className="w-4 h-4 transition-transform"
            style={{ color: 'var(--text-muted)', transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
            fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3">
          {/* Signals */}
          <div className="rounded-lg p-3" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
            {result.signals.map((s, i) => <SignalRow key={i} signal={s} />)}
          </div>
          {/* Score bar */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${result.score}%`, background: barColor, boxShadow: result.score > 30 ? `0 0 8px ${barColor}66` : 'none' }}
              />
            </div>
            <span className="text-xs font-mono font-data w-8 text-right" style={{ color: scoreColor }}>{result.score}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function ScoreRing({ score, verdict }: { score: number; verdict: VerdictLevel }) {
  const colorMap: Record<VerdictLevel, string> = {
    LOW: 'var(--safe)', MEDIUM: 'var(--warn)', HIGH: 'var(--high)', CRITICAL: 'var(--crit)',
  }
  const glowMap: Record<VerdictLevel, string> = {
    LOW: 'rgba(34,197,94,0.3)', MEDIUM: 'rgba(245,158,11,0.3)', HIGH: 'rgba(249,115,22,0.3)', CRITICAL: 'rgba(239,68,68,0.35)',
  }
  const color = colorMap[verdict]
  const glow  = glowMap[verdict]
  const r = 40
  const circ = 2 * Math.PI * r
  const offset = circ - (score / 100) * circ

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-32 h-32">
        {/* Outer glow ring */}
        <div className="absolute inset-2 rounded-full" style={{ boxShadow: `0 0 24px ${glow}`, borderRadius: '50%' }} />
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="7" />
          <circle cx="50" cy="50" r={r} fill="none" strokeWidth="7"
            strokeDasharray={circ} strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ stroke: color, transition: 'stroke-dashoffset 1s ease', filter: `drop-shadow(0 0 6px ${glow})` }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold font-data" style={{ color }}>{score}</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>/100</span>
        </div>
      </div>
      <span className="text-base font-bold tracking-widest uppercase" style={{ color }}>{verdict}</span>
    </div>
  )
}

interface Props {
  onComplete?: (result: AnalysisResult) => void
}

function ResultView({
  modules, score, verdict, aiVerdict, aiError, status, onReanalyze, fromCache,
}: {
  modules: ModuleResult[]
  score: number | null
  verdict: VerdictLevel | null
  aiVerdict: AIVerdict | null
  aiError: string | null
  status: 'running' | 'done'
  onReanalyze: () => void
  fromCache: boolean
}) {
  const orderedModules = MODULE_ORDER
    .filter(name => modules.find(m => m.module === name))
    .map(name => modules.find(m => m.module === name)!)

  return (
    <div className="w-full max-w-3xl mx-auto space-y-5">
      {/* Status bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {status === 'running' ? (
            <>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inset-0 rounded-full opacity-75" style={{ background: 'var(--accent)' }} />
                <span className="relative rounded-full h-2.5 w-2.5" style={{ background: 'var(--accent)' }} />
              </span>
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Analysis in progress…</span>
            </>
          ) : (
            <>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--safe)' }} />
              <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>Analysis complete</span>
            </>
          )}
        </div>

        {status === 'done' && (
          <div className="flex items-center gap-2">
            {fromCache && (
              <span className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-mono"
                style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                cached
              </span>
            )}
            <button
              onClick={onReanalyze}
              className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full transition-colors"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-primary)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-secondary)' }}
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Re-analyze
            </button>
          </div>
        )}
      </div>

      {/* Score ring */}
      {score !== null && verdict && (
        <div className="flex justify-center py-4">
          <ScoreRing score={score} verdict={verdict} />
        </div>
      )}

      {/* Module cards */}
      <div className="space-y-2">
        {orderedModules.map((m, i) => <ModuleCard key={m.module} result={m} index={i} />)}
      </div>

      {/* AI verdict inline */}
      {aiVerdict && (
        <div className="rounded-xl p-5 space-y-2 animate-in fade-in"
          style={{ background: 'rgba(34,211,238,0.04)', border: '1px solid rgba(34,211,238,0.15)' }}>
          <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
            <svg className="w-4 h-4" style={{ color: 'var(--accent)' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <span className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>AI Verdict</span>
            <span className="ml-auto text-xs font-data" style={{ color: 'var(--accent)' }}>{aiVerdict.confidence}% confidence</span>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{aiVerdict.summary}</p>
        </div>
      )}

      {/* AI error */}
      {aiError && (
        <div className="rounded-xl p-4 space-y-1.5"
          style={{ background: 'var(--high-dim)', border: '1px solid var(--high-border)' }}>
          <div className="flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--high)' }}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
            AI analysis failed
          </div>
          <p className="text-xs font-mono font-data break-all" style={{ color: 'var(--text-muted)' }}>{aiError}</p>
          <a href="/settings" className="text-xs hover:underline" style={{ color: 'var(--accent)' }}>Check your API key in Settings →</a>
        </div>
      )}
    </div>
  )
}

export default function ModuleStream({ onComplete }: Props) {
  const [modules, setModules]     = useState<ModuleResult[]>([])
  const [score, setScore]         = useState<number | null>(null)
  const [verdict, setVerdict]     = useState<VerdictLevel | null>(null)
  const [aiVerdict, setAiVerdict] = useState<AIVerdict | null>(null)
  const [aiError, setAiError]     = useState<string | null>(null)
  const [status, setStatus]       = useState<'loading' | 'running' | 'done' | 'error'>('loading')
  const [errorMsg, setErrorMsg]   = useState<string | null>(null)
  const [fromCache, setFromCache] = useState(false)
  const hasFetched = useRef(false)

  const loadFromCache = (): boolean => {
    try {
      const cachedFile  = sessionStorage.getItem(CACHE_FILE_KEY)
      const currentFile = sessionStorage.getItem('wov_pending_file_b64')
      if (!cachedFile || !currentFile || cachedFile !== currentFile) return false

      const cached = sessionStorage.getItem(CACHE_KEY)
      if (!cached) return false

      const result: AnalysisResult = JSON.parse(cached)
      setModules(result.modules)
      setScore(result.score)
      setVerdict(result.verdict)
      if (result.ai) setAiVerdict(result.ai)
      setStatus('done')
      setFromCache(true)
      onComplete?.(result)
      return true
    } catch { return false }
  }

  const runAnalysis = async () => {
    setModules([])
    setScore(null)
    setVerdict(null)
    setAiVerdict(null)
    setAiError(null)
    setFromCache(false)
    setStatus('loading')

    const b64     = sessionStorage.getItem('wov_pending_file_b64')
    const name    = sessionStorage.getItem('wov_pending_file_name') ?? 'email.eml'
    const keysRaw = sessionStorage.getItem('wov_pending_keys') ?? '{}'

    if (!b64) {
      setErrorMsg('No email found. Please go back and upload an email.')
      setStatus('error')
      return
    }

    const binary = atob(b64)
    const bytes  = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    const file = new File([new Blob([bytes])], name)

    const formData = new FormData()
    formData.append('file', file)
    formData.append('keys', keysRaw)

    setStatus('running')

    const resp = await fetch('/api/analyze', { method: 'POST', body: formData })
    if (!resp.ok || !resp.body) {
      setErrorMsg('Analysis request failed.')
      setStatus('error')
      return
    }

    const reader  = resp.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      const lines = buffer.split('\n\n')
      buffer = lines.pop() ?? ''

      for (const chunk of lines) {
        const line = chunk.replace(/^data: /, '').trim()
        if (!line) continue
        try {
          const event = JSON.parse(line)
          if (event.type === 'module') {
            setModules(prev => {
              const exists = prev.find(m => m.module === event.data.module)
              return exists ? prev.map(m => m.module === event.data.module ? event.data : m) : [...prev, event.data]
            })
          } else if (event.type === 'score') {
            setScore(event.data.score)
            setVerdict(event.data.verdict)
          } else if (event.type === 'ai') {
            setAiVerdict(event.data)
          } else if (event.type === 'ai_error') {
            setAiError(event.data.message)
          } else if (event.type === 'done') {
            setStatus('done')
            try {
              sessionStorage.setItem(CACHE_FILE_KEY, sessionStorage.getItem('wov_pending_file_b64') ?? '')
              sessionStorage.setItem(CACHE_KEY, JSON.stringify(event.data))
            } catch { /* ignore */ }
            try {
              const filename = sessionStorage.getItem('wov_pending_file_name') ?? 'email.eml'
              addToHistory(event.data, filename)
            } catch { /* ignore */ }
            onComplete?.(event.data)
          } else if (event.type === 'error') {
            setErrorMsg(event.data.message)
            setStatus('error')
          }
        } catch { /* ignore malformed chunks */ }
      }
    }
  }

  useEffect(() => {
    if (hasFetched.current) return
    hasFetched.current = true
    if (loadFromCache()) return
    runAnalysis().catch(e => { setErrorMsg(String(e)); setStatus('error') })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleReanalyze = () => {
    sessionStorage.removeItem(CACHE_KEY)
    sessionStorage.removeItem(CACHE_FILE_KEY)
    hasFetched.current = false
    runAnalysis().catch(e => { setErrorMsg(String(e)); setStatus('error') })
  }

  const hasAnyModule = modules.length > 0

  if ((status === 'loading' || status === 'running') && !hasAnyModule) return <ScanningLoader />

  if (status === 'error') {
    return (
      <div className="rounded-xl p-6 text-center space-y-2"
        style={{ background: 'var(--crit-dim)', border: '1px solid var(--crit-border)' }}>
        <p className="font-medium" style={{ color: 'var(--crit)' }}>Analysis failed</p>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{errorMsg}</p>
      </div>
    )
  }

  if (status === 'loading') return null

  return (
    <ResultView
      modules={modules}
      score={score}
      verdict={verdict}
      aiVerdict={aiVerdict}
      aiError={aiError}
      status={status as 'running' | 'done'}
      onReanalyze={handleReanalyze}
      fromCache={fromCache}
    />
  )
}

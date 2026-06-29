import type { AnalysisResult, VerdictLevel, AIVerdict, ModuleResult } from '@/types'

const HISTORY_KEY = 'wov_history'
const MAX_ENTRIES = 5

export interface HistoryEntry {
  id: string
  filename: string
  savedAt: string
  score: number
  verdict: VerdictLevel
  from: string
  subject: string
  modules: ModuleResult[]
  ai?: AIVerdict
  // Email stored without body/html to save localStorage space
  emailMeta: {
    from: string
    replyTo?: string
    to: string[]
    subject: string
    date?: string
    urls: string[]
    attachments: { filename: string; sha256?: string }[]
    receivedChain: string[]
    headers: Record<string, string>
    bodyExcerpt: string
  }
}

function toHistoryEntry(result: AnalysisResult, filename: string): HistoryEntry {
  return {
    id: result.id,
    filename,
    savedAt: new Date().toISOString(),
    score: result.score,
    verdict: result.verdict,
    from: result.email.from,
    subject: result.email.subject,
    modules: result.modules,
    ai: result.ai,
    emailMeta: {
      from: result.email.from,
      replyTo: result.email.replyTo,
      to: result.email.to,
      subject: result.email.subject,
      date: result.email.date,
      urls: result.email.urls,
      attachments: result.email.attachments.map(a => ({ filename: a.filename, sha256: a.sha256 })),
      receivedChain: result.email.receivedChain,
      headers: result.email.headers,
      bodyExcerpt: result.email.body.substring(0, 800),
    },
  }
}

export function getHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return []
    return JSON.parse(raw) as HistoryEntry[]
  } catch {
    return []
  }
}

export function addToHistory(result: AnalysisResult, filename: string): void {
  try {
    const entry = toHistoryEntry(result, filename)
    const history = getHistory().filter(e => e.id !== entry.id) // deduplicate
    history.unshift(entry)
    const trimmed = history.slice(0, MAX_ENTRIES)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed))
  } catch {
    // localStorage quota exceeded or unavailable — fail silently
  }
}

export function removeFromHistory(id: string): void {
  try {
    const history = getHistory().filter(e => e.id !== id)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
  } catch { /* ignore */ }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY)
  } catch { /* ignore */ }
}

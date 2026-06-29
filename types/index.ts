export interface Signal {
  label: string
  value: string | boolean | number
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical'
}

export interface ModuleResult {
  module: string
  status: 'pass' | 'warn' | 'fail' | 'skipped'
  score: number
  weight: number
  signals: Signal[]
  raw?: unknown
}

export interface Attachment {
  filename: string
  contentType: string
  size: number
  sha256: string
}

export interface ParsedEmail {
  from: string
  replyTo?: string
  to: string[]
  subject: string
  date?: string
  headers: Record<string, string>
  body: string
  bodyHtml?: string
  attachments: Attachment[]
  urls: string[]
  receivedChain: string[]
}

export interface AIVerdict {
  verdict: string
  confidence: number
  summary: string
  key_indicators: string[]
  recommendations: string[]
}

export type VerdictLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'

export interface AnalysisResult {
  id: string
  timestamp: string
  email: ParsedEmail
  modules: ModuleResult[]
  score: number
  verdict: VerdictLevel
  ai?: AIVerdict
}

export interface APIKeys {
  virustotal?: string
  urlscan?: string
  abuseipdb?: string
  ai_provider?: string
  ai_key?: string
  ai_model?: string
  ollama_url?: string
}

export type SSEEvent =
  | { type: 'module'; data: ModuleResult }
  | { type: 'score'; data: { score: number; verdict: VerdictLevel } }
  | { type: 'ai'; data: AIVerdict }
  | { type: 'ai_error'; data: { message: string } }
  | { type: 'error'; data: { message: string } }
  | { type: 'done'; data: AnalysisResult }

import { NextRequest } from 'next/server'

export const runtime = 'nodejs'
export const maxDuration = 30

interface ProbeResult {
  name: string
  status: 'ok' | 'error' | 'skipped' | 'timeout'
  latencyMs?: number
  detail?: string
  hint?: string
}

interface Keys {
  virustotal?: string
  abuseipdb?: string
  ai_provider?: string
  ai_key?: string
  ai_model?: string
  ollama_url?: string
}

async function probe(
  name: string,
  fn: () => Promise<ProbeResult>,
  timeoutMs = 10000
): Promise<ProbeResult> {
  const start = Date.now()
  try {
    const result = await Promise.race([
      fn(),
      new Promise<ProbeResult>((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), timeoutMs)
      ),
    ])
    return { ...result, latencyMs: result.latencyMs ?? Date.now() - start }
  } catch (e) {
    const msg = String(e)
    return {
      name,
      status: msg.includes('timeout') ? 'timeout' : 'error',
      latencyMs: Date.now() - start,
      detail: msg.includes('timeout') ? `No response in ${timeoutMs / 1000}s` : msg,
    }
  }
}

// ── Individual probes ──────────────────────────────────────────────────────────

async function probeVirusTotal(apiKey: string): Promise<ProbeResult> {
  // Lookup a known harmless file hash (empty string SHA256)
  const hash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  const start = Date.now()
  const res = await fetch(`https://www.virustotal.com/api/v3/files/${hash}`, {
    headers: { 'x-apikey': apiKey },
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (res.status === 401) return { name: 'VirusTotal', status: 'error', latencyMs, detail: 'Invalid API key (401)', hint: 'Check your VirusTotal API key in settings' }
  if (res.status === 429) return { name: 'VirusTotal', status: 'ok',    latencyMs, detail: 'Rate limited (free tier quota reached) — key is valid' }
  if (res.status === 404 || res.ok) return { name: 'VirusTotal', status: 'ok', latencyMs, detail: `HTTP ${res.status} — API reachable` }
  return { name: 'VirusTotal', status: 'error', latencyMs, detail: `HTTP ${res.status}`, hint: 'Unexpected status code' }
}

async function probeAbuseIPDB(apiKey: string): Promise<ProbeResult> {
  // Check Cloudflare's public DNS IP — known clean
  const start = Date.now()
  const res = await fetch('https://api.abuseipdb.com/api/v2/check?ipAddress=1.1.1.1&maxAgeInDays=30', {
    headers: { Key: apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (res.status === 401 || res.status === 403) return { name: 'AbuseIPDB', status: 'error', latencyMs, detail: 'Invalid API key', hint: 'Check your AbuseIPDB API key in settings' }
  if (res.status === 429) return { name: 'AbuseIPDB', status: 'ok', latencyMs, detail: 'Rate limited — key is valid' }
  if (res.ok) {
    const data = await res.json()
    const score = data?.data?.abuseConfidenceScore ?? '?'
    return { name: 'AbuseIPDB', status: 'ok', latencyMs, detail: `OK — 1.1.1.1 abuse score: ${score}%` }
  }
  return { name: 'AbuseIPDB', status: 'error', latencyMs, detail: `HTTP ${res.status}` }
}

async function probeURLhaus(): Promise<ProbeResult> {
  // Check a known whitelisted URL via URLhaus
  const start = Date.now()
  const body = new URLSearchParams({ url: 'https://www.google.com' })
  const res = await fetch('https://urlhaus-api.abuse.ch/v1/url/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (!res.ok) return { name: 'URLhaus', status: 'error', latencyMs, detail: `HTTP ${res.status}` }
  const data = await res.json()
  const qs = data?.query_status ?? 'unknown'
  return { name: 'URLhaus', status: 'ok', latencyMs, detail: `OK — google.com: ${qs}` }
}

async function probeCIRCLHashlookup(): Promise<ProbeResult> {
  // Lookup a known Windows system file (cmd.exe from NSRL)
  const sha256 = '9b74735f5e1f36b43cf7e0aa7c42a2c47c471a0a5b7d7e1e7f90a47b93abd0d7'
  const start = Date.now()
  const res = await fetch(`https://hashlookup.circl.lu/lookup/sha256/${sha256}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  // 404 = not found (still means API is reachable)
  if (res.status === 404 || res.ok) return { name: 'CIRCL Hashlookup', status: 'ok', latencyMs, detail: `OK — API reachable (HTTP ${res.status})` }
  return { name: 'CIRCL Hashlookup', status: 'error', latencyMs, detail: `HTTP ${res.status}` }
}

async function probeEmailRep(): Promise<ProbeResult> {
  const start = Date.now()
  const res = await fetch('https://emailrep.io/test@gmail.com', {
    headers: { 'User-Agent': 'WatchOver-SOC-Tool/1.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (res.status === 429) return { name: 'EmailRep', status: 'ok', latencyMs, detail: 'Rate limited (free tier) — API reachable', hint: 'EmailRep free tier: ~10 req/day without key' }
  if (res.ok) {
    const data = await res.json()
    const rep = data?.reputation ?? '?'
    return { name: 'EmailRep', status: 'ok', latencyMs, detail: `OK — gmail.com reputation: ${rep}` }
  }
  return { name: 'EmailRep', status: 'error', latencyMs, detail: `HTTP ${res.status}`, hint: 'EmailRep API may be down or rate limiting' }
}

async function probeWhois(): Promise<ProbeResult> {
  // WHOIS is a local npm package — just do a quick DNS/fetch to rdap.org which is the public RDAP service
  const start = Date.now()
  const res = await fetch('https://rdap.org/domain/google.com', {
    signal: AbortSignal.timeout(8000),
    headers: { Accept: 'application/json' },
  })
  const latencyMs = Date.now() - start
  if (res.ok) return { name: 'WHOIS (RDAP)', status: 'ok', latencyMs, detail: 'OK — rdap.org reachable' }
  return { name: 'WHOIS (RDAP)', status: 'error', latencyMs, detail: `HTTP ${res.status}`, hint: 'RDAP fallback may affect domain age lookups' }
}

async function probeClaude(apiKey: string): Promise<ProbeResult> {
  const start = Date.now()
  const res = await fetch('https://api.anthropic.com/v1/models', {
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (res.status === 401) return { name: 'Claude (Anthropic)', status: 'error', latencyMs, detail: 'Invalid API key', hint: 'Generate a key at console.anthropic.com' }
  if (res.ok) {
    const data = await res.json()
    const count = (data?.data as unknown[])?.length ?? 0
    return { name: 'Claude (Anthropic)', status: 'ok', latencyMs, detail: `OK — ${count} models available` }
  }
  return { name: 'Claude (Anthropic)', status: 'error', latencyMs, detail: `HTTP ${res.status}` }
}

async function probeOpenAI(apiKey: string): Promise<ProbeResult> {
  const start = Date.now()
  const res = await fetch('https://api.openai.com/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (res.status === 401) return { name: 'OpenAI', status: 'error', latencyMs, detail: 'Invalid API key', hint: 'Generate a key at platform.openai.com' }
  if (res.ok) {
    const data = await res.json()
    const count = (data?.data as unknown[])?.length ?? 0
    return { name: 'OpenAI', status: 'ok', latencyMs, detail: `OK — ${count} models available` }
  }
  return { name: 'OpenAI', status: 'error', latencyMs, detail: `HTTP ${res.status}` }
}

async function probeGemini(apiKey: string): Promise<ProbeResult> {
  const start = Date.now()
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`, {
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (res.status === 400 || res.status === 403) {
    const body = await res.json().catch(() => ({}))
    const msg = (body as Record<string, unknown>)?.error as Record<string, unknown>
    return { name: 'Gemini (Google)', status: 'error', latencyMs, detail: String(msg?.message ?? `HTTP ${res.status}`), hint: 'Generate a key at aistudio.google.com' }
  }
  if (res.ok) {
    const data = await res.json()
    const count = (data?.models as unknown[])?.length ?? 0
    return { name: 'Gemini (Google)', status: 'ok', latencyMs, detail: `OK — ${count} models available` }
  }
  return { name: 'Gemini (Google)', status: 'error', latencyMs, detail: `HTTP ${res.status}` }
}

async function probeOpenRouter(apiKey: string): Promise<ProbeResult> {
  const start = Date.now()
  const res = await fetch('https://openrouter.ai/api/v1/models', {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(8000),
  })
  const latencyMs = Date.now() - start
  if (res.status === 401) return { name: 'OpenRouter', status: 'error', latencyMs, detail: 'Invalid API key', hint: 'Generate a key at openrouter.ai/keys' }
  if (res.ok) {
    const data = await res.json()
    const count = (data?.data as unknown[])?.length ?? 0
    return { name: 'OpenRouter', status: 'ok', latencyMs, detail: `OK — ${count} models available` }
  }
  return { name: 'OpenRouter', status: 'error', latencyMs, detail: `HTTP ${res.status}` }
}

async function probeOllama(ollamaUrl: string): Promise<ProbeResult> {
  const url = ollamaUrl.replace(/\/$/, '')
  const start = Date.now()
  const res = await fetch(`${url}/api/tags`, {
    signal: AbortSignal.timeout(5000),
  })
  const latencyMs = Date.now() - start
  if (!res.ok) return { name: 'Ollama', status: 'error', latencyMs, detail: `HTTP ${res.status}`, hint: `Is Ollama running at ${url}?` }
  const data = await res.json()
  const models = (data?.models as Array<{ name: string }>)?.map(m => m.name) ?? []
  if (models.length === 0) return { name: 'Ollama', status: 'ok', latencyMs, detail: 'Reachable — no models pulled yet', hint: 'Run: ollama pull llama3' }
  return { name: 'Ollama', status: 'ok', latencyMs, detail: `OK — ${models.length} model${models.length > 1 ? 's' : ''}: ${models.slice(0, 3).join(', ')}` }
}

// ── Route handler ──────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  let keys: Keys = {}
  try {
    keys = await req.json()
  } catch { /* proceed with empty keys */ }

  const results: ProbeResult[] = []

  // Free / no-key APIs — always probe
  const freeProbes = await Promise.allSettled([
    probe('URLhaus',          probeURLhaus,         8000),
    probe('CIRCL Hashlookup', probeCIRCLHashlookup, 8000),
    probe('EmailRep',         probeEmailRep,        8000),
    probe('WHOIS (RDAP)',     probeWhois,            8000),
  ])
  for (const r of freeProbes) {
    results.push(r.status === 'fulfilled' ? r.value : { name: 'unknown', status: 'error', detail: String(r.reason) })
  }

  // Key-gated APIs
  if (keys.virustotal) {
    results.push(await probe('VirusTotal', () => probeVirusTotal(keys.virustotal!)))
  } else {
    results.push({ name: 'VirusTotal', status: 'skipped', detail: 'No API key configured' })
  }

  if (keys.abuseipdb) {
    results.push(await probe('AbuseIPDB', () => probeAbuseIPDB(keys.abuseipdb!)))
  } else {
    results.push({ name: 'AbuseIPDB', status: 'skipped', detail: 'No API key configured' })
  }

  // AI provider
  const provider = keys.ai_provider
  const aiKey    = keys.ai_key

  if (!provider || provider === 'none') {
    results.push({ name: 'AI Provider', status: 'skipped', detail: 'No AI provider configured' })
  } else if (provider === 'ollama') {
    results.push(await probe('Ollama', () => probeOllama(keys.ollama_url || 'http://localhost:11434'), 6000))
  } else if (!aiKey) {
    results.push({ name: `AI (${provider})`, status: 'skipped', detail: 'No API key configured for AI provider' })
  } else if (provider === 'claude') {
    results.push(await probe('Claude (Anthropic)', () => probeClaude(aiKey)))
  } else if (provider === 'openai') {
    results.push(await probe('OpenAI', () => probeOpenAI(aiKey)))
  } else if (provider === 'gemini') {
    results.push(await probe('Gemini (Google)', () => probeGemini(aiKey)))
  } else if (provider === 'openrouter') {
    results.push(await probe('OpenRouter', () => probeOpenRouter(aiKey)))
  } else {
    results.push({ name: `AI (${provider})`, status: 'skipped', detail: 'No diagnostic available for this provider' })
  }

  return Response.json({ results })
}

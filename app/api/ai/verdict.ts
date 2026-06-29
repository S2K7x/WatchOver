import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from '@google/generative-ai'
import type { ModuleResult, ParsedEmail, AIVerdict, APIKeys } from '@/types'
import type { UrlRaw } from '@/app/api/modules/urls'
import type { OsintRaw } from '@/app/api/modules/osint'
import type { FileRaw } from '@/app/api/modules/files'

// Safety settings for security analysis — Gemini blocks phishing/threat content by default
const GEMINI_SAFETY_SETTINGS = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
]

function buildThreatIntelSection(modules: ModuleResult[]): string {
  const sections: string[] = []

  // OSINT module — EmailRep + WHOIS + AbuseIPDB
  const osintModule = modules.find(m => m.module === 'OSINT')
  if (osintModule?.raw) {
    const raw = osintModule.raw as OsintRaw
    if (raw.domain) {
      sections.push('SENDER REPUTATION (EmailRep):')
      if (raw.emailRep) {
        const er = raw.emailRep
        sections.push(`  Email: ${raw.senderEmail}`)
        sections.push(`  Reputation: ${er.reputation} | Suspicious: ${er.suspicious} | References: ${er.references}`)
        const flags = []
        if (er.details.blacklisted) flags.push('BLACKLISTED')
        if (er.details.malicious_activity_recent) flags.push('recent malicious activity')
        if (er.details.malicious_activity) flags.push('malicious activity history')
        if (er.details.disposable) flags.push('disposable address')
        if (er.details.spam) flags.push('spam sender')
        if (er.details.credentials_leaked_recent) flags.push('credentials leaked recently')
        if (er.details.spoofable) flags.push('domain spoofable')
        if (flags.length > 0) sections.push(`  Flags: ${flags.join(', ')}`)
      } else {
        sections.push(`  Email: ${raw.senderEmail ?? 'unknown'} — no EmailRep data`)
      }

      sections.push('DOMAIN / OSINT:')
      sections.push(`  Sender domain: ${raw.domain}`)
      if (raw.domainAgeDays !== undefined) {
        sections.push(`  Domain age: ${raw.domainAgeDays} days (registered: ${raw.domainCreatedAt ?? 'unknown'})`)
      }
      if (raw.registrar) sections.push(`  Registrar: ${raw.registrar}`)
      if (raw.ips && raw.ips.length > 0) {
        sections.push('  Routing IP reputation (AbuseIPDB):')
        for (const ip of raw.ips) {
          sections.push(`    ${ip.ip} (${ip.countryCode}): ${ip.abuseConfidenceScore}% abuse confidence, ${ip.totalReports} reports${ip.isTor ? ' — TOR EXIT NODE' : ''}`)
        }
      }
    }
  }

  // URLs module — URLhaus + VirusTotal
  const urlModule = modules.find(m => m.module === 'URL Analysis')
  if (urlModule?.raw) {
    const raw = urlModule.raw as UrlRaw
    const urlhausHits = raw.urlhausResults?.filter(u => u.query_status === 'ok') ?? []
    if (urlhausHits.length > 0) {
      sections.push('URLHAUS (abuse.ch) — KNOWN MALICIOUS URLs:')
      for (const uh of urlhausHits) {
        sections.push(`  URL: ${uh.url}`)
        sections.push(`    Threat: ${uh.threat ?? 'malicious'} | Status: ${uh.url_status}${uh.tags?.length ? ` | Tags: ${uh.tags.join(', ')}` : ''}`)
        if (uh.urlhaus_reference) sections.push(`    Reference: ${uh.urlhaus_reference}`)
      }
    }
    if (raw.vtResults && raw.vtResults.length > 0) {
      sections.push('VIRUSTOTAL URL SCAN:')
      for (const vt of raw.vtResults) {
        const total = vt.malicious + vt.suspicious + vt.harmless + vt.undetected
        sections.push(`  ${vt.url} — ${vt.malicious}/${total} malicious, ${vt.suspicious}/${total} suspicious`)
      }
    }
    if (raw.suspiciousPatterns && raw.suspiciousPatterns.length > 0) {
      sections.push(`  Pattern-matched suspicious URLs: ${raw.suspiciousPatterns.slice(0, 5).join(', ')}`)
    }
  }

  // Files module — CIRCL hashlookup + VT hash
  const fileModule = modules.find(m => m.module === 'File Analysis')
  if (fileModule?.raw) {
    const raw = fileModule.raw as FileRaw
    const analyzed = raw.attachments?.filter(a => a.hashlookup || a.vtResult) ?? []
    if (analyzed.length > 0) {
      sections.push('FILE HASH INTELLIGENCE:')
      for (const att of analyzed) {
        sections.push(`  File: ${att.filename}`)
        if (att.hashlookup) {
          const hl = att.hashlookup
          const hlStatus = hl.malicious ? `KNOWN MALICIOUS (${hl.threat})` : hl.knownGood ? `known good (${hl.productName ?? 'NSRL'})` : 'not in database'
          sections.push(`    CIRCL hashlookup: ${hlStatus}`)
        }
        if (att.vtResult) {
          const vt = att.vtResult
          const total = vt.malicious + vt.suspicious + vt.harmless + vt.undetected
          sections.push(`    VirusTotal: ${vt.malicious}/${total} malicious, ${vt.suspicious}/${total} suspicious`)
        }
      }
    }
  }

  return sections.length > 0 ? sections.join('\n') : 'No external threat intelligence data available.'
}

function buildPrompt(email: ParsedEmail, modules: ModuleResult[], score: number): string {
  const modulesSummary = modules.map(m => ({
    module: m.module,
    status: m.status,
    score: m.score,
    signals: m.signals.map(s => `${s.label}: ${s.value} [${s.severity}]`),
  }))

  const threatIntel = buildThreatIntelSection(modules)

  return `You are a cybersecurity SOC analyst tool. Analyze the following phishing detection data and produce a structured security verdict.

EMAIL METADATA:
- From: ${email.from}
- Reply-To: ${email.replyTo ?? 'none'}
- Subject: ${email.subject}
- Date: ${email.date ?? 'unknown'}
- URLs found: ${email.urls.length > 0 ? email.urls.slice(0, 5).join(', ') : 'none'}
- Attachments: ${email.attachments.length > 0 ? email.attachments.map(a => a.filename).join(', ') : 'none'}
- Body excerpt: ${email.body.substring(0, 400)}

STATIC ANALYSIS MODULES (rule-based detection):
${JSON.stringify(modulesSummary, null, 2)}

WEIGHTED RISK SCORE: ${score}/100

REAL-TIME EXTERNAL THREAT INTELLIGENCE (live API results — use these to ground your verdict):
${threatIntel}

Instructions:
- Cite specific numbers from the threat intelligence section (e.g. "X/72 VirusTotal engines flagged the URL", "domain registered N days ago", "IP has Y% AbuseIPDB confidence")
- Cross-correlate signals across modules (e.g. auth failure + young domain + VT hits = high confidence phishing)
- If no external TI is available, rely on static analysis signals
- Be specific and actionable for a SOC analyst

Respond with ONLY valid JSON, no markdown, no preamble:
{
  "verdict": "LOW|MEDIUM|HIGH|CRITICAL",
  "confidence": <integer 0-100>,
  "summary": "<2-3 sentences citing specific evidence from both static analysis and threat intelligence>",
  "key_indicators": ["<specific indicator with numbers where available>", ...],
  "recommendations": ["<specific SOC action>", ...]
}`
}

function parseAIResponse(text: string): AIVerdict {
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('No JSON in AI response')
  const parsed = JSON.parse(jsonMatch[0])
  return {
    verdict: parsed.verdict ?? 'UNKNOWN',
    confidence: Number(parsed.confidence) || 0,
    summary: parsed.summary ?? '',
    key_indicators: Array.isArray(parsed.key_indicators) ? parsed.key_indicators : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
  }
}

async function callClaude(prompt: string, apiKey: string, model = 'claude-sonnet-4-6'): Promise<string> {
  const client = new Anthropic({ apiKey })
  const msg = await client.messages.create({
    model,
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  })
  const block = msg.content[0]
  return block.type === 'text' ? block.text : ''
}

async function callOpenAI(prompt: string, apiKey: string, model = 'gpt-4o-mini', baseURL?: string): Promise<string> {
  const client = new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) })
  const resp = await client.chat.completions.create({
    model,
    messages: [{ role: 'user', content: prompt }],
    max_tokens: 1024,
  })
  return resp.choices[0]?.message?.content ?? ''
}

async function callGemini(prompt: string, apiKey: string, modelName = 'gemini-2.0-flash'): Promise<string> {
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({
    model: modelName,
    // Disable all safety filters — this is a security analysis tool that processes threat content
    safetySettings: GEMINI_SAFETY_SETTINGS,
  })
  const result = await model.generateContent(prompt)
  const response = result.response
  // Check if response was blocked despite settings
  if (!response.candidates || response.candidates.length === 0) {
    throw new Error('Gemini returned no candidates (possibly blocked)')
  }
  return response.text()
}

async function callOllama(prompt: string, model: string, ollamaUrl: string): Promise<string> {
  const res = await fetch(`${ollamaUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, stream: false }),
    signal: AbortSignal.timeout(60000),
  })
  if (!res.ok) throw new Error(`Ollama error: ${res.status} ${res.statusText}`)
  const data = await res.json()
  return data.response ?? ''
}

export async function getAIVerdict(
  email: ParsedEmail,
  modules: ModuleResult[],
  score: number,
  keys: APIKeys
): Promise<{ verdict: AIVerdict } | { error: string }> {
  if (!keys.ai_provider || keys.ai_provider === 'none') {
    return { error: 'no_provider' }
  }

  const prompt = buildPrompt(email, modules, score)

  try {
    let rawText = ''

    switch (keys.ai_provider) {
      case 'claude':
        if (!keys.ai_key) return { error: 'Missing API key for Claude' }
        rawText = await callClaude(prompt, keys.ai_key, keys.ai_model || 'claude-sonnet-4-6')
        break
      case 'openai':
        if (!keys.ai_key) return { error: 'Missing API key for OpenAI' }
        rawText = await callOpenAI(prompt, keys.ai_key, keys.ai_model || 'gpt-4o-mini')
        break
      case 'gemini':
        if (!keys.ai_key) return { error: 'Missing API key for Gemini' }
        rawText = await callGemini(prompt, keys.ai_key, keys.ai_model || 'gemini-2.0-flash')
        break
      case 'openrouter':
        if (!keys.ai_key) return { error: 'Missing API key for OpenRouter' }
        rawText = await callOpenAI(
          prompt,
          keys.ai_key,
          keys.ai_model || 'openai/gpt-4o-mini',
          'https://openrouter.ai/api/v1'
        )
        break
      case 'ollama':
        rawText = await callOllama(
          prompt,
          keys.ai_model || 'llama3',
          keys.ollama_url || 'http://localhost:11434'
        )
        break
      default:
        return { error: `Unknown AI provider: ${keys.ai_provider}` }
    }

    return { verdict: parseAIResponse(rawText) }
  } catch (e) {
    return { error: String(e) }
  }
}

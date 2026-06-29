import { checkUrl, type VTUrlResult } from '@/lib/api/virustotal'
import { checkUrlhausBulk, type URLhausResult } from '@/lib/api/urlhaus'
import type { ParsedEmail, ModuleResult, Signal, APIKeys } from '@/types'

export interface UrlRaw {
  urls: string[]
  vtResults: VTUrlResult[]
  urlhausResults: URLhausResult[]
  suspiciousPatterns: string[]
}

export async function runUrlModule(email: ParsedEmail, keys: APIKeys): Promise<ModuleResult> {
  try {
    const signals: Signal[] = []
    let score = 0
    const vtResults: VTUrlResult[] = []
    const suspiciousPatterns: string[] = []

    if (!email.urls || email.urls.length === 0) {
      signals.push({ label: 'No URLs found in email', value: 'none', severity: 'info' })
      const raw: UrlRaw = { urls: [], vtResults: [], urlhausResults: [], suspiciousPatterns: [] }
      return { module: 'URL Analysis', status: 'pass', score: 0, weight: 0.20, signals, raw }
    }

    signals.push({ label: 'URLs extracted', value: email.urls.length, severity: 'info' })

    // Static pattern checks
    const suspicious = email.urls.filter(url => {
      const lower = url.toLowerCase()
      return (
        /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(url) ||
        lower.includes('bit.ly') || lower.includes('tinyurl') || lower.includes('t.co') ||
        lower.includes('ngrok') || lower.includes('webhook') ||
        (lower.match(/[^.]{25,}\./g) ?? []).length > 0
      )
    })
    suspiciousPatterns.push(...suspicious)
    if (suspicious.length > 0) {
      signals.push({ label: 'Suspicious URL patterns', value: suspicious.slice(0, 3).join(', '), severity: 'high' })
      score += suspicious.length * 15
    }

    // URLhaus — free, no key — run for all emails
    const urlhausResults = await checkUrlhausBulk(email.urls)
    for (const uh of urlhausResults) {
      if (uh.query_status === 'is_whitelisted') continue
      if (uh.query_status === 'ok' && uh.url_status) {
        const isActive = uh.url_status === 'online'
        const severity = isActive ? 'critical' : 'high'
        signals.push({
          label: `URLhaus: ${uh.url.substring(0, 60)}`,
          value: `${uh.threat ?? 'malicious'} — ${uh.url_status}${uh.tags?.length ? ` [${uh.tags.join(', ')}]` : ''}`,
          severity,
        })
        score += isActive ? 50 : 30
      }
    }

    if (urlhausResults.length === 0 && email.urls.length > 0) {
      signals.push({ label: 'URLhaus', value: 'no matches in malicious URL database', severity: 'info' })
    }

    // VirusTotal — requires API key
    if (keys.virustotal) {
      const urlsToCheck = email.urls.slice(0, 5)
      const results = await Promise.allSettled(urlsToCheck.map(url => checkUrl(url, keys.virustotal!)))

      for (const result of results) {
        if (result.status !== 'fulfilled' || !result.value) continue
        const vt = result.value
        vtResults.push(vt)
        const total = vt.malicious + vt.suspicious + vt.harmless + vt.undetected
        if (vt.malicious > 0 || vt.suspicious > 0) {
          signals.push({
            label: `VT: ${vt.url.substring(0, 60)}`,
            value: `${vt.malicious}/${total} engines flagged`,
            severity: vt.malicious > 2 ? 'critical' : vt.malicious > 0 ? 'high' : 'medium',
          })
          score += vt.malicious * 20 + vt.suspicious * 10
        } else if (total > 0) {
          signals.push({ label: `VT clean: ${vt.url.substring(0, 50)}`, value: `0/${total} engines`, severity: 'info' })
        }
      }
    } else {
      signals.push({ label: 'VirusTotal', value: 'skipped (no API key)', severity: 'info' })
    }

    const clampedScore = Math.min(score, 100)
    const status = clampedScore === 0 ? 'pass' : clampedScore < 40 ? 'warn' : 'fail'
    const raw: UrlRaw = { urls: email.urls, vtResults, urlhausResults, suspiciousPatterns }

    return { module: 'URL Analysis', status, score: clampedScore, weight: 0.20, signals, raw }
  } catch (e) {
    return { module: 'URL Analysis', status: 'skipped', score: 0, weight: 0.20, signals: [{ label: 'Error', value: String(e), severity: 'info' }] }
  }
}

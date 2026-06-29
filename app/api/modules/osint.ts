import { lookupWhois } from '@/lib/api/whois'
import { checkIP, type AbuseIPDBResult } from '@/lib/api/abuseipdb'
import { checkEmail, extractEmailAddress, type EmailRepResult } from '@/lib/api/emailrep'
import type { ParsedEmail, ModuleResult, Signal, APIKeys } from '@/types'

export interface OsintRaw {
  domain: string
  senderEmail?: string
  emailRep?: EmailRepResult
  domainAgeDays?: number
  domainCreatedAt?: string
  registrar?: string
  ips: Array<AbuseIPDBResult & { isTor?: boolean }>
}

function extractDomain(from: string): string {
  const emailMatch = from.match(/<([^>]+)>/) ?? [null, from]
  const addr = emailMatch[1] ?? from
  return addr.includes('@') ? addr.split('@')[1].toLowerCase().trim() : ''
}

function extractIPs(receivedChain: string[]): string[] {
  const ipRegex = /\[(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\]/g
  const ips: string[] = []
  for (const header of receivedChain) {
    let match: RegExpExecArray | null
    while ((match = ipRegex.exec(header)) !== null) {
      const ip = match[1]
      if (!ip.startsWith('10.') && !ip.startsWith('192.168.') && !ip.startsWith('127.') && !ip.startsWith('172.')) {
        ips.push(ip)
      }
    }
  }
  return [...new Set(ips)]
}

export async function runOsintModule(email: ParsedEmail, keys: APIKeys): Promise<ModuleResult> {
  try {
    const signals: Signal[] = []
    let score = 0
    const raw: OsintRaw = { domain: '', ips: [] }

    const domain = extractDomain(email.from)
    if (!domain) {
      signals.push({ label: 'Could not extract sender domain', value: 'unknown', severity: 'info' })
      return { module: 'OSINT', status: 'warn', score: 10, weight: 0.10, signals, raw }
    }

    raw.domain = domain
    signals.push({ label: 'Sender domain', value: domain, severity: 'info' })

    // EmailRep — sender address reputation (no key required)
    const senderEmail = extractEmailAddress(email.from)
    raw.senderEmail = senderEmail
    const [emailRepResult, whois] = await Promise.all([
      checkEmail(senderEmail),
      lookupWhois(domain),
    ])

    if (emailRepResult) {
      raw.emailRep = emailRepResult
      const d = emailRepResult.details

      if (emailRepResult.suspicious || emailRepResult.reputation === 'none' || emailRepResult.reputation === 'low') {
        const repSeverity = d.malicious_activity_recent ? 'critical' : d.malicious_activity || d.blacklisted ? 'high' : 'medium'
        signals.push({
          label: `EmailRep: ${senderEmail}`,
          value: `reputation=${emailRepResult.reputation}, suspicious=${emailRepResult.suspicious}`,
          severity: repSeverity,
        })
        if (d.malicious_activity_recent) score += 40
        else if (d.malicious_activity) score += 25
        else if (emailRepResult.reputation === 'none') score += 10
        else score += 5
      } else {
        signals.push({
          label: `EmailRep: ${senderEmail}`,
          value: `reputation=${emailRepResult.reputation} (${emailRepResult.references} references)`,
          severity: 'info',
        })
      }

      if (d.disposable) {
        signals.push({ label: 'Disposable email address', value: senderEmail, severity: 'high' })
        score += 20
      }
      if (d.blacklisted) {
        signals.push({ label: 'Email address blacklisted', value: senderEmail, severity: 'critical' })
        score += 30
      }
      if (d.credentials_leaked_recent) {
        signals.push({ label: 'Credentials leaked recently', value: 'account may be compromised', severity: 'medium' })
        score += 10
      }
      if (d.spoofable && !d.spf_strict && !d.dmarc_enforced) {
        signals.push({ label: 'Domain spoofable', value: 'no SPF/DMARC enforcement', severity: 'medium' })
        score += 10
      }
    } else {
      signals.push({ label: 'EmailRep', value: 'no data (rate limit or invalid address)', severity: 'info' })
    }

    // WHOIS — domain age
    if (whois?.ageInDays !== undefined) {
      const age = whois.ageInDays
      raw.domainAgeDays = age
      raw.domainCreatedAt = whois.creationDate?.toISOString()
      raw.registrar = whois.registrar
      const ageSeverity = age < 7 ? 'critical' : age < 30 ? 'high' : age < 90 ? 'medium' : 'info'
      signals.push({
        label: 'Domain age',
        value: `${age} days${whois.registrar ? ` — ${whois.registrar}` : ''}`,
        severity: ageSeverity,
      })
      if (age < 7) score += 50
      else if (age < 30) score += 35
      else if (age < 90) score += 15
    } else {
      signals.push({ label: 'Domain age', value: 'could not determine', severity: 'low' })
      score += 5
    }

    // AbuseIPDB — routing IPs
    const ips = extractIPs(email.receivedChain)
    if (ips.length > 0 && keys.abuseipdb) {
      const ipResults = await Promise.allSettled(ips.slice(0, 3).map(ip => checkIP(ip, keys.abuseipdb!)))
      for (const result of ipResults) {
        if (result.status !== 'fulfilled' || !result.value) continue
        const ipr = result.value
        raw.ips.push(ipr)
        const severity = ipr.abuseConfidenceScore > 75 ? 'critical' : ipr.abuseConfidenceScore > 30 ? 'high' : ipr.abuseConfidenceScore > 10 ? 'medium' : 'info'
        signals.push({
          label: `IP: ${ipr.ip} (${ipr.countryCode})`,
          value: `AbuseIPDB: ${ipr.abuseConfidenceScore}% confidence, ${ipr.totalReports} reports`,
          severity,
        })
        if (ipr.abuseConfidenceScore > 75) score += 30
        else if (ipr.abuseConfidenceScore > 30) score += 15
        if (ipr.isTor) {
          signals.push({ label: 'Tor exit node', value: ipr.ip, severity: 'high' })
          score += 20
        }
      }
    } else if (ips.length > 0) {
      signals.push({ label: 'IPs in routing chain', value: ips.slice(0, 3).join(', '), severity: 'info' })
      if (!keys.abuseipdb) signals.push({ label: 'AbuseIPDB', value: 'skipped (no API key)', severity: 'info' })
    } else {
      signals.push({ label: 'No public IPs in routing chain', value: 'none', severity: 'info' })
    }

    const clampedScore = Math.min(score, 100)
    const status = clampedScore === 0 ? 'pass' : clampedScore < 40 ? 'warn' : 'fail'

    return { module: 'OSINT', status, score: clampedScore, weight: 0.10, signals, raw }
  } catch (e) {
    return { module: 'OSINT', status: 'skipped', score: 0, weight: 0.10, signals: [{ label: 'Error', value: String(e), severity: 'info' }] }
  }
}

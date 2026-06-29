const BASE = 'https://emailrep.io'

export interface EmailRepResult {
  email: string
  reputation: 'high' | 'medium' | 'low' | 'none'
  suspicious: boolean
  references: number
  details: {
    blacklisted: boolean
    malicious_activity: boolean
    malicious_activity_recent: boolean
    credentials_leaked: boolean
    credentials_leaked_recent: boolean
    data_breach: boolean
    spam: boolean
    free_provider: boolean
    disposable: boolean
    spoofable: boolean
    spf_strict: boolean
    dmarc_enforced: boolean
    domain_reputation: string
    new_domain: boolean
    days_since_domain_creation?: number
    suspicious_tld: boolean
    deliverable?: boolean
    valid_mx?: boolean
  }
}

export async function checkEmail(email: string): Promise<EmailRepResult | null> {
  try {
    const normalized = email.toLowerCase().trim()
    if (!normalized.includes('@')) return null

    const res = await fetch(`${BASE}/${encodeURIComponent(normalized)}`, {
      headers: {
        'User-Agent': 'WatchOver-SOC-Tool/1.0',
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    })

    // 400 = invalid email, 401/429 = rate limit
    if (!res.ok) return null

    const data = await res.json()
    if (!data?.email) return null

    return data as EmailRepResult
  } catch {
    return null
  }
}

export function extractEmailAddress(from: string): string {
  const angleMatch = from.match(/<([^>]+)>/)
  if (angleMatch) return angleMatch[1].trim()
  // Plain email without angle brackets
  const emailMatch = from.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)
  return emailMatch ? emailMatch[0].trim() : from.trim()
}

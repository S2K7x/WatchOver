import type { ParsedEmail, ModuleResult, Signal } from '@/types'

function extractEmail(str: string): string {
  const match = str.match(/<([^>]+)>/)
  return match ? match[1].toLowerCase() : str.toLowerCase().trim()
}

function extractDomain(emailOrAddr: string): string {
  const addr = extractEmail(emailOrAddr)
  return addr.includes('@') ? addr.split('@')[1] : ''
}

function extractDisplayName(str: string): string {
  const match = str.match(/^"?([^"<]+)"?\s*</)
  return match ? match[1].trim() : ''
}

export async function runHeaderModule(email: ParsedEmail): Promise<ModuleResult> {
  try {
    const signals: Signal[] = []
    let score = 0

    const fromDomain = extractDomain(email.from)
    const replyToDomain = email.replyTo ? extractDomain(email.replyTo) : null
    const displayName = extractDisplayName(email.from)

    // Display name impersonation (e.g. "PayPal" but not @paypal.com)
    const knownBrands = ['paypal', 'microsoft', 'google', 'amazon', 'apple', 'facebook', 'netflix', 'bank', 'irs', 'fedex', 'dhl', 'ups']
    const displayNameLower = displayName.toLowerCase()
    const brandImpersonation = knownBrands.some(b => displayNameLower.includes(b) && !fromDomain.includes(b))
    if (brandImpersonation) {
      signals.push({ label: 'Display name brand impersonation', value: displayName, severity: 'critical' })
      score += 40
    }

    // Reply-To mismatch
    if (replyToDomain && replyToDomain !== fromDomain) {
      signals.push({ label: 'Reply-To domain mismatch', value: `From: ${fromDomain} → Reply-To: ${replyToDomain}`, severity: 'high' })
      score += 30
    }

    // Free email provider as sender domain for suspicious subject
    const freeProviders = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'protonmail.com', 'yandex.com']
    if (freeProviders.includes(fromDomain)) {
      signals.push({ label: 'Sender uses free email provider', value: fromDomain, severity: 'low' })
      score += 10
    }

    // No Received chain (crafted header)
    if (email.receivedChain.length === 0) {
      signals.push({ label: 'No Received chain (possibly crafted)', value: 'missing', severity: 'medium' })
      score += 15
    }

    // Subject urgency keywords
    const urgentSubjectWords = ['urgent', 'immediate', 'action required', 'verify', 'suspended', 'compromised', 'confirm', 'limited time']
    const subjectLower = email.subject.toLowerCase()
    const subjectUrgency = urgentSubjectWords.filter(w => subjectLower.includes(w))
    if (subjectUrgency.length > 0) {
      signals.push({ label: 'Urgent language in subject', value: subjectUrgency.join(', '), severity: 'medium' })
      score += subjectUrgency.length * 5
    }

    if (signals.length === 0) {
      signals.push({ label: 'Header checks passed', value: 'no anomalies detected', severity: 'info' })
    }

    const clampedScore = Math.min(score, 100)
    const status = clampedScore === 0 ? 'pass' : clampedScore < 40 ? 'warn' : 'fail'

    return { module: 'Header Parser', status, score: clampedScore, weight: 0.20, signals }
  } catch (e) {
    return { module: 'Header Parser', status: 'skipped', score: 0, weight: 0.20, signals: [{ label: 'Error', value: String(e), severity: 'info' }] }
  }
}

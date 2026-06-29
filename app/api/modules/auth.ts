import type { ParsedEmail, ModuleResult, Signal } from '@/types'

type AuthResult = 'pass' | 'fail' | 'softfail' | 'neutral' | 'none' | 'unknown'

function parseAuthResult(headers: Record<string, string>): { spf: AuthResult; dkim: AuthResult; dmarc: AuthResult } {
  const authHeader = Object.entries(headers)
    .filter(([k]) => k.includes('authentication-results'))
    .map(([, v]) => v.toLowerCase())
    .join(' ')

  const received_spf = (headers['received-spf'] ?? '').toLowerCase()

  function extract(text: string, key: string): AuthResult {
    const regex = new RegExp(`${key}=(pass|fail|softfail|neutral|none)`, 'i')
    const match = text.match(regex)
    return (match ? match[1].toLowerCase() : 'unknown') as AuthResult
  }

  const spfFromAuth = extract(authHeader, 'spf')
  const spfFromReceived = extract(received_spf, '')
  const spf = spfFromAuth !== 'unknown' ? spfFromAuth : (received_spf.includes('pass') ? 'pass' : received_spf.includes('fail') ? 'fail' : 'unknown')

  const dkim = extract(authHeader, 'dkim')
  const dmarc = extract(authHeader, 'dmarc')

  return { spf, dkim, dmarc }
}

export async function runAuthModule(email: ParsedEmail): Promise<ModuleResult> {
  try {
    const signals: Signal[] = []
    let score = 0

    const { spf, dkim, dmarc } = parseAuthResult(email.headers)

    const spfSeverity = spf === 'pass' ? 'info' : spf === 'softfail' ? 'medium' : spf === 'fail' ? 'high' : 'low'
    signals.push({ label: 'SPF', value: spf, severity: spfSeverity })
    if (spf === 'fail') score += 40
    else if (spf === 'softfail') score += 20
    else if (spf === 'none' || spf === 'unknown') score += 10

    const dkimSeverity = dkim === 'pass' ? 'info' : dkim === 'fail' ? 'high' : 'low'
    signals.push({ label: 'DKIM', value: dkim, severity: dkimSeverity })
    if (dkim === 'fail') score += 30
    else if (dkim === 'none' || dkim === 'unknown') score += 10

    const dmarcSeverity = dmarc === 'pass' ? 'info' : dmarc === 'fail' ? 'critical' : 'low'
    signals.push({ label: 'DMARC', value: dmarc, severity: dmarcSeverity })
    if (dmarc === 'fail') score += 30
    else if (dmarc === 'none' || dmarc === 'unknown') score += 10

    // All three unknown means no auth headers — suspicious
    if (spf === 'unknown' && dkim === 'unknown' && dmarc === 'unknown') {
      signals.push({ label: 'No authentication headers found', value: 'missing', severity: 'medium' })
    }

    const clampedScore = Math.min(score, 100)
    const status = clampedScore === 0 ? 'pass' : clampedScore < 40 ? 'warn' : 'fail'

    return { module: 'Auth Checker', status, score: clampedScore, weight: 0.25, signals }
  } catch (e) {
    return { module: 'Auth Checker', status: 'skipped', score: 0, weight: 0.25, signals: [{ label: 'Error', value: String(e), severity: 'info' }] }
  }
}

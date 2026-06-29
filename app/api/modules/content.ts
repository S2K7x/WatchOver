import type { ParsedEmail, ModuleResult, Signal } from '@/types'

const URGENCY_WORDS = [
  'urgent', 'immediately', 'action required', 'act now', 'limited time',
  'verify your account', 'confirm your identity', 'suspended', 'compromised',
  'unauthorized access', 'click here', 'login now', 'wire transfer',
  'bank account', 'social security', 'password expired', 'update your info',
  'prize', 'winner', 'congratulations', 'free gift', 'claim your',
]

const FINANCIAL_WORDS = [
  'wire transfer', 'bank account', 'routing number', 'credit card',
  'gift card', 'bitcoin', 'cryptocurrency', 'payment', 'invoice overdue',
]

export async function runContentModule(email: ParsedEmail): Promise<ModuleResult> {
  try {
    const signals: Signal[] = []
    let score = 0
    const body = (email.body + ' ' + email.subject).toLowerCase()

    // Urgency language
    const urgencyHits = URGENCY_WORDS.filter(w => body.includes(w))
    if (urgencyHits.length > 0) {
      signals.push({
        label: 'Urgency language detected',
        value: urgencyHits.slice(0, 5).join(', '),
        severity: urgencyHits.length >= 3 ? 'high' : 'medium',
      })
      score += Math.min(urgencyHits.length * 8, 35)
    }

    // Financial manipulation
    const financialHits = FINANCIAL_WORDS.filter(w => body.includes(w))
    if (financialHits.length > 0) {
      signals.push({
        label: 'Financial manipulation language',
        value: financialHits.slice(0, 3).join(', '),
        severity: 'high',
      })
      score += Math.min(financialHits.length * 10, 30)
    }

    // Excessive caps ratio
    const letters = email.body.replace(/[^a-zA-Z]/g, '')
    const upperRatio = letters.length > 50 ? (email.body.replace(/[^A-Z]/g, '').length / letters.length) : 0
    if (upperRatio > 0.4) {
      signals.push({ label: 'Excessive uppercase ratio', value: `${Math.round(upperRatio * 100)}%`, severity: 'low' })
      score += 10
    }

    // Many exclamation marks
    const exclamations = (email.body.match(/!/g) ?? []).length
    if (exclamations > 5) {
      signals.push({ label: 'Excessive exclamation marks', value: String(exclamations), severity: 'low' })
      score += 5
    }

    // Very short body (might be pure phishing link)
    if (email.body.trim().length < 100 && email.urls.length > 0) {
      signals.push({ label: 'Very short body with URL', value: `${email.body.trim().length} chars`, severity: 'medium' })
      score += 15
    }

    if (signals.length === 0) {
      signals.push({ label: 'Content checks passed', value: 'no suspicious language', severity: 'info' })
    }

    const clampedScore = Math.min(score, 100)
    const status = clampedScore === 0 ? 'pass' : clampedScore < 40 ? 'warn' : 'fail'

    return { module: 'Content Scanner', status, score: clampedScore, weight: 0.15, signals }
  } catch (e) {
    return { module: 'Content Scanner', status: 'skipped', score: 0, weight: 0.15, signals: [{ label: 'Error', value: String(e), severity: 'info' }] }
  }
}

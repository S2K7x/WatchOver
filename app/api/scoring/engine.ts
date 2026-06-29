import type { ModuleResult, VerdictLevel } from '@/types'

export function computeScore(modules: ModuleResult[]): { score: number; verdict: VerdictLevel } {
  const active = modules.filter(m => m.status !== 'skipped')

  if (active.length === 0) return { score: 0, verdict: 'LOW' }

  const totalWeight = active.reduce((sum, m) => sum + m.weight, 0)
  const weightedSum = active.reduce((sum, m) => sum + m.score * m.weight, 0)

  const score = Math.round(totalWeight > 0 ? weightedSum / totalWeight : 0)
  const verdict = scoreToVerdict(score)

  return { score, verdict }
}

export function scoreToVerdict(score: number): VerdictLevel {
  if (score <= 25) return 'LOW'
  if (score <= 50) return 'MEDIUM'
  if (score <= 75) return 'HIGH'
  return 'CRITICAL'
}

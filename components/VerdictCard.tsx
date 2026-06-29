'use client'

import type { AIVerdict, VerdictLevel } from '@/types'

const verdictConfig: Record<VerdictLevel, {
  glowClass: string; dimVar: string; borderVar: string; colorVar: string; label: string; icon: string
}> = {
  LOW: {
    glowClass: 'glow-safe',
    dimVar:    'var(--safe-dim)',
    borderVar: 'var(--safe-border)',
    colorVar:  'var(--safe)',
    label:     'Low Risk',
    icon:      '✓',
  },
  MEDIUM: {
    glowClass: 'glow-warn',
    dimVar:    'var(--warn-dim)',
    borderVar: 'var(--warn-border)',
    colorVar:  'var(--warn)',
    label:     'Medium Risk',
    icon:      '!',
  },
  HIGH: {
    glowClass: 'glow-high',
    dimVar:    'var(--high-dim)',
    borderVar: 'var(--high-border)',
    colorVar:  'var(--high)',
    label:     'High Risk',
    icon:      '!!',
  },
  CRITICAL: {
    glowClass: 'glow-crit',
    dimVar:    'var(--crit-dim)',
    borderVar: 'var(--crit-border)',
    colorVar:  'var(--crit)',
    label:     'Critical Threat',
    icon:      '!!!',
  },
}

interface Props {
  verdict: VerdictLevel
  score: number
  ai?: AIVerdict
}

export default function VerdictCard({ verdict, score, ai }: Props) {
  const cfg = verdictConfig[verdict]

  return (
    <div
      className={`rounded-2xl p-6 space-y-5 animate-in fade-in ${cfg.glowClass}`}
      style={{ background: cfg.dimVar, border: `1px solid ${cfg.borderVar}` }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {/* Verdict icon */}
          <div className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg flex-shrink-0"
            style={{ background: `rgba(${cfg.colorVar === 'var(--safe)' ? '34,197,94' : cfg.colorVar === 'var(--warn)' ? '245,158,11' : cfg.colorVar === 'var(--high)' ? '249,115,22' : '239,68,68'},0.15)`, color: cfg.colorVar, border: `1px solid ${cfg.borderVar}` }}>
            {cfg.icon}
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest mb-0.5 font-mono" style={{ color: 'var(--text-muted)' }}>Final Verdict</p>
            <h2 className="text-2xl font-bold" style={{ color: cfg.colorVar }}>{cfg.label}</h2>
            <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Risk score: <span className="font-mono font-bold font-data" style={{ color: 'var(--text-primary)' }}>{score}/100</span>
            </p>
          </div>
        </div>

        {ai && (
          <div className="text-right flex-shrink-0">
            <p className="text-xs uppercase tracking-widest mb-0.5 font-mono" style={{ color: 'var(--text-muted)' }}>AI Confidence</p>
            <p className="text-3xl font-bold font-data" style={{ color: cfg.colorVar }}>{ai.confidence}<span className="text-lg">%</span></p>
          </div>
        )}
      </div>

      {/* Divider */}
      <div style={{ height: '1px', background: `${cfg.borderVar}` }} />

      {ai ? (
        <>
          {/* Summary */}
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-widest font-mono" style={{ color: 'var(--text-muted)' }}>AI Analysis</p>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{ai.summary}</p>
          </div>

          {/* Key indicators */}
          {ai.key_indicators.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-widest font-mono" style={{ color: 'var(--text-muted)' }}>Key Indicators</p>
              <ul className="space-y-1.5">
                {ai.key_indicators.map((indicator, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--text-primary)' }}>
                    <span className="mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.colorVar }} />
                    {indicator}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommendations */}
          {ai.recommendations.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-widest font-mono" style={{ color: 'var(--text-muted)' }}>Recommendations</p>
              <ul className="space-y-1.5">
                {ai.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
                    <span className="mt-0.5 flex-shrink-0" style={{ color: 'var(--accent)' }}>→</span>
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Configure an AI provider in{' '}
          <a href="/settings" className="transition-colors hover:underline" style={{ color: 'var(--accent)' }}>Settings</a>
          {' '}to get a detailed AI analysis with key indicators and SOC recommendations.
        </p>
      )}
    </div>
  )
}

'use client'

import type { AnalysisResult } from '@/types'

interface Props {
  result: AnalysisResult
}

const SEVERITY_COLORS: Record<string, [number, number, number]> = {
  info:     [100, 116, 139],
  low:      [163, 230, 53],
  medium:   [245, 158, 11],
  high:     [249, 115, 22],
  critical: [239,  68,  68],
}

const VERDICT_COLORS: Record<string, [number, number, number]> = {
  LOW:      [34, 197, 94],
  MEDIUM:   [245, 158, 11],
  HIGH:     [249, 115, 22],
  CRITICAL: [239,  68,  68],
}

function escHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export default function ReportExport({ result }: Props) {
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `watchover-${result.id.substring(0, 8)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportPdf = async () => {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const W = 210, M = 18, CW = W - M * 2
    let y = 0

    const rgb  = (r: number, g: number, b: number) => doc.setTextColor(r, g, b)
    const fill = (r: number, g: number, b: number) => doc.setFillColor(r, g, b)
    const draw = (r: number, g: number, b: number) => doc.setDrawColor(r, g, b)

    const addLine = (text: string, size = 10, bold = false, indent = 0) => {
      doc.setFontSize(size)
      doc.setFont('helvetica', bold ? 'bold' : 'normal')
      const lines = doc.splitTextToSize(text, CW - indent)
      lines.forEach((line: string) => {
        if (y > 272) { doc.addPage(); y = M }
        doc.text(line, M + indent, y)
        y += size * 0.42 + 1.5
      })
    }
    const gap = (h = 4) => { y += h }

    // Header bar
    fill(8, 13, 24)
    doc.rect(0, 0, W, 22, 'F')
    rgb(34, 211, 238)
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text('WatchOver', M, 13)
    rgb(148, 163, 184)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text('Phishing Email Analysis Report', M + 38, 13)
    fill(34, 211, 238)
    doc.rect(0, 22, W, 1.5, 'F')
    y = 32

    // Metadata
    rgb(148, 163, 184)
    addLine(`Generated: ${new Date(result.timestamp).toLocaleString()}   |   Report ID: ${result.id}`, 7.5)
    gap(2)

    // Verdict banner
    const vc = VERDICT_COLORS[result.verdict] ?? [100, 116, 139]
    // Verdict banner background (solid tinted rect — no alpha API in jsPDF)
    fill(Math.round(vc[0] * 0.15 + 8), Math.round(vc[1] * 0.15 + 13), Math.round(vc[2] * 0.15 + 24))
    doc.rect(M, y, CW, 18, 'F')
    draw(vc[0], vc[1], vc[2])
    doc.setLineWidth(0.5)
    doc.rect(M, y, CW, 18, 'S')
    rgb(vc[0], vc[1], vc[2])
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(result.verdict, M + 5, y + 11)
    const verdictLabel = { LOW: 'Low Risk', MEDIUM: 'Medium Risk', HIGH: 'High Risk', CRITICAL: 'Critical Threat' }[result.verdict] ?? result.verdict
    rgb(80, 90, 110)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text(`${verdictLabel}   ·   Score: ${result.score}/100`, M + 30, y + 8)
    if (result.ai) {
      rgb(100, 116, 139)
      doc.setFontSize(9)
      doc.setFont('helvetica', 'normal')
      doc.text(`AI Confidence: ${result.ai.confidence}%`, M + 30, y + 14)
    }
    y += 22

    const section = (title: string) => {
      gap(4)
      fill(15, 23, 42)
      doc.rect(M, y, CW, 8, 'F')
      rgb(148, 163, 184)
      doc.setFontSize(8)
      doc.setFont('helvetica', 'bold')
      doc.text(title.toUpperCase(), M + 4, y + 5.5)
      y += 12
    }

    // Email metadata
    section('Email Metadata')
    const meta: [string, string][] = [
      ['From',        result.email.from],
      ['Subject',     result.email.subject],
      ['Date',        result.email.date ?? 'unknown'],
      ['URLs',        result.email.urls.length.toString()],
      ['Attachments', result.email.attachments.length.toString()],
    ]
    for (const [k, v] of meta) {
      rgb(100, 116, 139)
      doc.setFontSize(8.5)
      doc.setFont('helvetica', 'bold')
      doc.text(`${k}:`, M, y)
      rgb(80, 90, 110)
      doc.setFont('helvetica', 'normal')
      const lines = doc.splitTextToSize(v, CW - 22)
      lines.forEach((line: string, li: number) => {
        if (y > 272) { doc.addPage(); y = M }
        doc.text(line, M + 22, y + li * 4.5)
      })
      y += Math.max(lines.length, 1) * 4.5 + 1
    }

    // Modules
    section('Module Results')
    for (const m of result.modules) {
      if (y > 252) { doc.addPage(); y = M }
      const sc = m.score > 60 ? VERDICT_COLORS.CRITICAL : m.score > 30 ? VERDICT_COLORS.MEDIUM : VERDICT_COLORS.LOW
      fill(20, 30, 55)
      doc.rect(M, y, CW, 7, 'F')
      rgb(sc[0], sc[1], sc[2])
      doc.setFontSize(8.5)
      doc.setFont('helvetica', 'bold')
      doc.text(m.module, M + 3, y + 5)
      rgb(100, 116, 139)
      doc.setFont('helvetica', 'normal')
      doc.text(`${m.status.toUpperCase()}  ·  Score: ${m.score}/100`, M + CW - 50, y + 5)
      y += 9
      for (const s of m.signals) {
        const sc2 = SEVERITY_COLORS[s.severity] ?? SEVERITY_COLORS.info
        rgb(sc2[0], sc2[1], sc2[2])
        doc.setFontSize(7.5)
        doc.setFont('helvetica', 'bold')
        doc.text('●', M + 3, y)
        rgb(80, 90, 110)
        doc.setFont('helvetica', 'normal')
        const lines = doc.splitTextToSize(`${s.label}: ${String(s.value)}`, CW - 14)
        lines.forEach((line: string, li: number) => {
          if (y > 272) { doc.addPage(); y = M }
          doc.text(line, M + 8, y + li * 4.2)
        })
        y += Math.max(lines.length, 1) * 4.2 + 0.5
      }
      gap(3)
    }

    // AI
    if (result.ai) {
      section('AI Analysis')
      const vc2 = VERDICT_COLORS[result.ai.verdict] ?? [100, 116, 139]
      rgb(vc2[0], vc2[1], vc2[2])
      addLine(`${result.ai.verdict} — ${result.ai.confidence}% confidence`, 10, true)
      gap(2)
      rgb(80, 90, 110)
      addLine(result.ai.summary, 9)
      gap(3)
      if (result.ai.key_indicators.length > 0) {
        rgb(100, 116, 139)
        addLine('Key Indicators', 8.5, true)
        gap(1)
        for (const ind of result.ai.key_indicators) {
          rgb(80, 90, 110)
          addLine(`• ${ind}`, 8.5, false, 4)
        }
        gap(2)
      }
      if (result.ai.recommendations.length > 0) {
        rgb(100, 116, 139)
        addLine('Recommendations', 8.5, true)
        gap(1)
        for (const rec of result.ai.recommendations) {
          rgb(34, 211, 238)
          doc.text('→', M + 4, y)
          rgb(80, 90, 110)
          doc.setFontSize(8.5)
          const lines = doc.splitTextToSize(rec, CW - 14)
          doc.text(lines, M + 10, y)
          y += Math.max(lines.length, 1) * 4.2 + 1
        }
      }
    }

    // Footer on all pages
    const totalPages = (doc as unknown as { getNumberOfPages?: () => number }).getNumberOfPages?.() ?? 1
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p)
      fill(8, 13, 24)
      doc.rect(0, 285, W, 12, 'F')
      rgb(75, 85, 99)
      doc.setFontSize(7)
      doc.setFont('helvetica', 'normal')
      doc.text('Generated by WatchOver — open-source phishing analysis', M, 291)
      doc.text(`Page ${p} / ${totalPages}`, W - M, 291, { align: 'right' })
    }

    doc.save(`watchover-${result.id.substring(0, 8)}.pdf`)
  }

  const exportHtml = () => {
    const verdictColor = {
      LOW: '#22c55e', MEDIUM: '#f59e0b', HIGH: '#f97316', CRITICAL: '#ef4444',
    }[result.verdict] ?? '#94a3b8'
    const verdictLabel = {
      LOW: 'Low Risk', MEDIUM: 'Medium Risk', HIGH: 'High Risk', CRITICAL: 'Critical Threat',
    }[result.verdict] ?? result.verdict
    const verdictRgb = {
      LOW: '34,197,94', MEDIUM: '245,158,11', HIGH: '249,115,22', CRITICAL: '239,68,68',
    }[result.verdict] ?? '100,116,139'

    const sevColor = (s: string) => ({
      info: '#64748b', low: '#a3e635', medium: '#f59e0b', high: '#f97316', critical: '#ef4444',
    }[s] ?? '#64748b')

    const modulesHtml = result.modules.map(m => {
      const mc = m.score > 60 ? '#ef4444' : m.score > 30 ? '#f59e0b' : '#22c55e'
      const mcRgb = m.score > 60 ? '239,68,68' : m.score > 30 ? '245,158,11' : '34,197,94'
      const signalsHtml = m.signals.map(s => `
        <div style="display:flex;justify-content:space-between;gap:16px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
          <span style="display:flex;align-items:flex-start;gap:6px;color:#94a3b8;font-size:12px">
            <span style="width:6px;height:6px;border-radius:50%;background:${sevColor(s.severity)};flex-shrink:0;margin-top:4px"></span>
            ${escHtml(s.label)}
          </span>
          <span style="color:${sevColor(s.severity)};font-size:12px;font-family:monospace;text-align:right;max-width:55%;word-break:break-word">
            ${escHtml(String(s.value))}
          </span>
        </div>`).join('')
      return `
      <div style="background:#0f1728;border:1px solid rgba(255,255,255,0.07);border-radius:10px;margin-bottom:8px;overflow:hidden">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:rgba(255,255,255,0.02)">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="background:rgba(${mcRgb},0.1);color:${mc};border:1px solid ${mc}44;padding:2px 8px;border-radius:6px;font-size:11px;font-family:monospace;text-transform:uppercase">${escHtml(m.status)}</span>
            <span style="color:#f1f5f9;font-size:13px;font-weight:500">${escHtml(m.module)}</span>
          </div>
          <span style="color:${mc};font-family:monospace;font-size:13px;font-weight:700">${m.score}<span style="color:#475569;font-size:11px">/100</span></span>
        </div>
        <div style="padding:12px 16px;background:#162035">${signalsHtml}</div>
      </div>`
    }).join('')

    const aiHtml = result.ai ? `
    <div style="background:rgba(34,211,238,0.04);border:1px solid rgba(34,211,238,0.15);border-radius:10px;padding:20px;margin-top:16px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px">
        <span style="color:#22d3ee">⚡</span>
        <span style="color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.1em;font-family:monospace">AI Analysis</span>
        <span style="margin-left:auto;color:#22d3ee;font-family:monospace;font-size:12px">${result.ai.confidence}% confidence</span>
      </div>
      <p style="color:#94a3b8;font-size:13px;line-height:1.6;margin:0 0 16px">${escHtml(result.ai.summary)}</p>
      ${result.ai.key_indicators.length ? `
        <p style="color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.1em;font-family:monospace;margin:0 0 8px">Key Indicators</p>
        ${result.ai.key_indicators.map(i => `<div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:6px"><span style="color:${verdictColor};margin-top:3px;flex-shrink:0">●</span><span style="color:#f1f5f9;font-size:13px">${escHtml(i)}</span></div>`).join('')}
      ` : ''}
      ${result.ai.recommendations.length ? `
        <p style="color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.1em;font-family:monospace;margin:16px 0 8px">Recommendations</p>
        ${result.ai.recommendations.map(r => `<div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:6px"><span style="color:#22d3ee;flex-shrink:0">→</span><span style="color:#94a3b8;font-size:13px">${escHtml(r)}</span></div>`).join('')}
      ` : ''}
    </div>` : ''

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>WatchOver Report — ${escHtml(result.email.subject || result.id)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#080d18;color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
</style>
</head>
<body>
<div style="background:#0f1728;border-bottom:1px solid rgba(255,255,255,0.07);padding:14px 24px;display:flex;align-items:center;gap:10px;position:sticky;top:0;z-index:10">
  <div style="width:26px;height:26px;border-radius:7px;background:linear-gradient(135deg,#06b6d4,#0284c7);display:flex;align-items:center;justify-content:center;color:white;font-size:14px">⚔</div>
  <span style="font-weight:600;font-size:15px">WatchOver</span>
  <span style="color:#475569;font-size:13px;margin-left:8px">Phishing Analysis Report</span>
  <span style="margin-left:auto;color:#475569;font-size:11px;font-family:monospace">${escHtml(new Date(result.timestamp).toLocaleString())}</span>
</div>
<div style="max-width:800px;margin:0 auto;padding:32px 24px">

  <div style="background:rgba(${verdictRgb},0.08);border:1px solid ${verdictColor}44;border-radius:14px;padding:24px;margin-bottom:24px;display:flex;align-items:center;gap:20px;flex-wrap:wrap">
    <div>
      <div style="color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.12em;font-family:monospace;margin-bottom:6px">Final Verdict</div>
      <div style="font-size:28px;font-weight:700;color:${verdictColor};line-height:1">${escHtml(verdictLabel)}</div>
      <div style="color:#94a3b8;font-size:13px;margin-top:6px">Risk score: <span style="font-family:monospace;font-weight:700;color:#f1f5f9">${result.score}/100</span></div>
    </div>
    ${result.ai ? `<div style="margin-left:auto;text-align:right"><div style="color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.12em;font-family:monospace;margin-bottom:4px">AI Confidence</div><div style="font-size:32px;font-weight:700;color:${verdictColor};font-family:monospace">${result.ai.confidence}%</div></div>` : ''}
  </div>

  <div style="background:#0f1728;border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:20px;margin-bottom:16px">
    <p style="color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.1em;font-family:monospace;margin-bottom:14px">Email Metadata</p>
    ${[
      ['From',        result.email.from],
      ['Subject',     result.email.subject],
      ['Date',        result.email.date ?? 'unknown'],
      ['URLs found',  String(result.email.urls.length)],
      ['Attachments', String(result.email.attachments.length)],
    ].map(([k, v]) => `<div style="display:flex;gap:16px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05)"><span style="color:#64748b;font-size:12px;font-family:monospace;width:100px;flex-shrink:0">${escHtml(k)}</span><span style="color:#94a3b8;font-size:12px;word-break:break-all">${escHtml(v)}</span></div>`).join('')}
  </div>

  <p style="color:#475569;font-size:11px;text-transform:uppercase;letter-spacing:.1em;font-family:monospace;margin-bottom:12px">Module Results</p>
  ${modulesHtml}
  ${aiHtml}

  <div style="margin-top:32px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.06);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
    <span style="color:#334155;font-size:11px">Generated by WatchOver — open-source phishing analysis</span>
    <span style="color:#334155;font-size:11px;font-family:monospace">${escHtml(result.id)}</span>
  </div>
</div>
</body>
</html>`

    const blob = new Blob([html], { type: 'text/html' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `watchover-${result.id.substring(0, 8)}.html`
    a.click()
    URL.revokeObjectURL(url)
  }

  const btnBase: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: '8px',
    padding: '8px 12px', borderRadius: '8px', fontSize: '14px',
    cursor: 'pointer', transition: 'all 0.15s',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.08)',
    color: 'var(--text-secondary)',
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
      <button style={btnBase} onClick={exportJson}
        onMouseEnter={e => { Object.assign((e.currentTarget as HTMLButtonElement).style, { background: 'rgba(255,255,255,0.07)', color: 'var(--text-primary)' }) }}
        onMouseLeave={e => { Object.assign((e.currentTarget as HTMLButtonElement).style, { background: 'rgba(255,255,255,0.04)', color: 'var(--text-secondary)' }) }}
      >
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
        Export JSON
      </button>

      <button style={btnBase} onClick={exportPdf}
        onMouseEnter={e => { Object.assign((e.currentTarget as HTMLButtonElement).style, { background: 'rgba(255,255,255,0.07)', color: 'var(--text-primary)' }) }}
        onMouseLeave={e => { Object.assign((e.currentTarget as HTMLButtonElement).style, { background: 'rgba(255,255,255,0.04)', color: 'var(--text-secondary)' }) }}
      >
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Export PDF
      </button>

      <button
        style={{ ...btnBase, background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.2)', color: 'var(--accent)' }}
        onClick={exportHtml}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(34,211,238,0.1)' }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(34,211,238,0.06)' }}
      >
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
        Export HTML
      </button>
    </div>
  )
}

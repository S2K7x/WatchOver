'use client'

import { useState } from 'react'
import Link from 'next/link'
import ModuleStream from '@/components/ModuleStream'
import VerdictCard from '@/components/VerdictCard'
import ReportExport from '@/components/ReportExport'
import type { AnalysisResult } from '@/types'

export default function AnalyzePage() {
  const [result, setResult] = useState<AnalysisResult | null>(null)

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-8">
      {/* Back */}
      <Link href="/" className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-300 text-sm transition-colors">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        New analysis
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Email Analysis</h1>
        <p className="text-zinc-500 text-sm mt-1">Modules executing in real time</p>
      </div>

      {/* Module stream + verdict */}
      <ModuleStream onComplete={setResult} />

      {/* Verdict card (shown after completion) */}
      {result && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <VerdictCard verdict={result.verdict} score={result.score} ai={result.ai} />

          {/* Export */}
          <div className="space-y-2">
            <p className="text-zinc-500 text-xs uppercase tracking-widest">Export Report</p>
            <ReportExport result={result} />
          </div>

          {/* Email metadata */}
          <details className="group rounded-lg border border-zinc-800 bg-zinc-900/50 overflow-hidden">
            <summary className="px-4 py-3 text-zinc-400 text-sm cursor-pointer hover:text-zinc-200 hover:bg-zinc-800/30 transition-colors select-none">
              Email metadata
            </summary>
            <div className="px-4 pb-4 space-y-2 text-xs text-zinc-500 font-mono">
              <div><span className="text-zinc-600">From: </span>{result.email.from}</div>
              {result.email.replyTo && <div><span className="text-zinc-600">Reply-To: </span>{result.email.replyTo}</div>}
              <div><span className="text-zinc-600">Subject: </span>{result.email.subject}</div>
              <div><span className="text-zinc-600">Date: </span>{result.email.date ?? 'unknown'}</div>
              {result.email.urls.length > 0 && (
                <div>
                  <span className="text-zinc-600">URLs ({result.email.urls.length}): </span>
                  {result.email.urls.map((u, i) => (
                    <div key={i} className="pl-4 truncate text-zinc-500">{u}</div>
                  ))}
                </div>
              )}
            </div>
          </details>
        </div>
      )}
    </div>
  )
}

import { NextRequest } from 'next/server'
import { parseEml } from '@/lib/parsers/eml'
import { parsePlaintext } from '@/lib/parsers/plaintext'
import { parseMsg } from '@/lib/parsers/msg'
import { runHeaderModule } from '@/app/api/modules/header'
import { runAuthModule } from '@/app/api/modules/auth'
import { runContentModule } from '@/app/api/modules/content'
import { runUrlModule } from '@/app/api/modules/urls'
import { runFileModule } from '@/app/api/modules/files'
import { runOsintModule } from '@/app/api/modules/osint'
import { computeScore } from '@/app/api/scoring/engine'
import { getAIVerdict } from '@/app/api/ai/verdict'
import type { ParsedEmail, ModuleResult, APIKeys, SSEEvent } from '@/types'

export const runtime = 'nodejs'
export const maxDuration = 120

function sse(event: SSEEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: SSEEvent) => {
        controller.enqueue(encoder.encode(sse(event)))
      }

      try {
        const formData = await req.formData()
        const file = formData.get('file') as File | null
        const keysRaw = formData.get('keys') as string | null
        const keys: APIKeys = keysRaw ? JSON.parse(keysRaw) : {}

        let email: ParsedEmail

        if (!file) {
          send({ type: 'error', data: { message: 'No file provided' } })
          controller.close()
          return
        }

        const buffer = Buffer.from(await file.arrayBuffer())
        const name = file.name.toLowerCase()

        if (name.endsWith('.eml')) {
          email = await parseEml(buffer)
        } else if (name.endsWith('.msg')) {
          email = parseMsg(buffer)
        } else {
          email = parsePlaintext(buffer.toString('utf-8'))
        }

        // Run all modules concurrently, stream each result as it completes
        const moduleRunners = [
          () => runHeaderModule(email),
          () => runAuthModule(email),
          () => runContentModule(email),
          () => runUrlModule(email, keys),
          () => runFileModule(email, keys),
          () => runOsintModule(email, keys),
        ]

        const modules: ModuleResult[] = []

        await Promise.allSettled(
          moduleRunners.map(async runner => {
            const result = await runner()
            modules.push(result)
            send({ type: 'module', data: result })
          })
        )

        // Scoring
        const { score, verdict } = computeScore(modules)
        send({ type: 'score', data: { score, verdict } })

        // AI verdict
        let aiVerdict = undefined
        const aiResult = await getAIVerdict(email, modules, score, keys)
        if ('verdict' in aiResult) {
          aiVerdict = aiResult.verdict
          send({ type: 'ai', data: aiVerdict })
        } else if (aiResult.error !== 'no_provider') {
          // Surface real errors (wrong key, blocked, etc.) — not shown for "no provider configured"
          send({ type: 'ai_error', data: { message: aiResult.error } })
        }

        // Final result
        const result = {
          id: crypto.randomUUID(),
          timestamp: new Date().toISOString(),
          email,
          modules,
          score,
          verdict,
          ...(aiVerdict ? { ai: aiVerdict } : {}),
        }
        send({ type: 'done', data: result })
      } catch (e) {
        send({ type: 'error', data: { message: String(e) } })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  })
}

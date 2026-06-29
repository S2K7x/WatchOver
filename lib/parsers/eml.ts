import { simpleParser } from 'mailparser'
import { createHash } from 'crypto'
import type { ParsedEmail, Attachment } from '@/types'

function extractUrls(text: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"')\]]+/gi
  const matches = text.match(urlRegex) ?? []
  return [...new Set(matches.map(u => u.replace(/[.,;:!?]+$/, '')))]
}

export async function parseEml(buffer: Buffer): Promise<ParsedEmail> {
  const parsed = await simpleParser(buffer)

  const headers: Record<string, string> = {}
  parsed.headerLines?.forEach(h => {
    headers[h.key.toLowerCase()] = h.line.substring(h.line.indexOf(':') + 1).trim()
  })

  const receivedChain: string[] = []
  const rawReceived = parsed.headers.get('received')
  if (Array.isArray(rawReceived)) {
    rawReceived.forEach(r => receivedChain.push(String(r)))
  } else if (rawReceived) {
    receivedChain.push(String(rawReceived))
  }

  const body = parsed.text ?? ''
  const bodyHtml = parsed.html || undefined
  const urlsFromText = extractUrls(body)
  const urlsFromHtml = bodyHtml ? extractUrls(bodyHtml) : []
  const urls = [...new Set([...urlsFromText, ...urlsFromHtml])]

  const attachments: Attachment[] = (parsed.attachments ?? []).map(att => {
    const content = att.content as Buffer
    const sha256 = createHash('sha256').update(content).digest('hex')
    return {
      filename: att.filename ?? 'unknown',
      contentType: att.contentType,
      size: content.length,
      sha256,
    }
  })

  const from = parsed.from?.text ?? ''
  const replyTo = parsed.replyTo?.text
  const to = parsed.to
    ? Array.isArray(parsed.to)
      ? parsed.to.map(a => a.text)
      : [parsed.to.text]
    : []

  return {
    from,
    replyTo,
    to,
    subject: parsed.subject ?? '',
    date: parsed.date?.toISOString(),
    headers,
    body,
    bodyHtml,
    attachments,
    urls,
    receivedChain,
  }
}

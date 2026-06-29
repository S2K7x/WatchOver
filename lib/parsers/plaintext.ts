import type { ParsedEmail } from '@/types'

function extractUrls(text: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"')\]]+/gi
  const matches = text.match(urlRegex) ?? []
  return [...new Set(matches.map(u => u.replace(/[.,;:!?]+$/, '')))]
}

function extractHeader(text: string, key: string): string {
  const regex = new RegExp(`^${key}:\\s*(.+)$`, 'im')
  const match = text.match(regex)
  return match ? match[1].trim() : ''
}

export function parsePlaintext(text: string): ParsedEmail {
  const from = extractHeader(text, 'From') || extractHeader(text, 'De')
  const replyTo = extractHeader(text, 'Reply-To') || undefined
  const toRaw = extractHeader(text, 'To') || extractHeader(text, 'À')
  const to = toRaw ? [toRaw] : []
  const subject = extractHeader(text, 'Subject') || extractHeader(text, 'Objet')
  const date = extractHeader(text, 'Date') || undefined

  const receivedLines: string[] = []
  const receivedRegex = /^Received:(.+(?:\n\t.+)*)/gim
  let match: RegExpExecArray | null
  while ((match = receivedRegex.exec(text)) !== null) {
    receivedLines.push(match[1].trim())
  }

  return {
    from,
    replyTo,
    to,
    subject,
    date,
    headers: {},
    body: text,
    attachments: [],
    urls: extractUrls(text),
    receivedChain: receivedLines,
  }
}

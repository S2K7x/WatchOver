import type { ParsedEmail } from '@/types'

// .msg files require binary parsing (CFBF format). We do a best-effort text extraction
// since @msg-reader/core has limited ESM/CJS compatibility in Next.js edge.
// For production, replace with a proper .msg library if needed.
function extractUrls(text: string): string[] {
  const urlRegex = /https?:\/\/[^\s<>"')\]]+/gi
  const matches = text.match(urlRegex) ?? []
  return [...new Set(matches.map(u => u.replace(/[.,;:!?]+$/, '')))]
}

export function parseMsg(buffer: Buffer): ParsedEmail {
  // Extract printable strings from binary blob as fallback
  const text = buffer
    .toString('latin1')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\xff]/g, ' ')
    .replace(/\s+/g, ' ')

  const subjectMatch = text.match(/Subject[\s:]+([^\n\r]{1,200})/i)
  const fromMatch = text.match(/From[\s:]+([^\n\r]{1,200})/i)

  return {
    from: fromMatch ? fromMatch[1].trim() : '',
    to: [],
    subject: subjectMatch ? subjectMatch[1].trim() : '',
    headers: {},
    body: text,
    attachments: [],
    urls: extractUrls(text),
    receivedChain: [],
  }
}

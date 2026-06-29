const BASE = 'https://www.virustotal.com/api/v3'

export interface VTUrlResult {
  url: string
  malicious: number
  suspicious: number
  harmless: number
  undetected: number
  permalink: string
}

export interface VTFileResult {
  hash: string
  malicious: number
  suspicious: number
  harmless: number
  undetected: number
  name?: string
}

async function vtGet(path: string, apiKey: string) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'x-apikey': apiKey },
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) return null
  return res.json()
}

// VT v3 requires RFC 4648 unpadded base64url encoding for URL identifiers
function encodeUrlId(url: string): string {
  return Buffer.from(url).toString('base64url')
}

function extractStats(data: unknown): { malicious: number; suspicious: number; harmless: number; undetected: number } | null {
  const d = data as Record<string, unknown>
  const attrs = (d?.data as Record<string, unknown>)?.attributes as Record<string, unknown>
  const stats = attrs?.last_analysis_stats as Record<string, number> | undefined
  if (!stats) return null
  return {
    malicious: stats.malicious ?? 0,
    suspicious: stats.suspicious ?? 0,
    harmless: stats.harmless ?? 0,
    undetected: stats.undetected ?? 0,
  }
}

export async function checkUrl(url: string, apiKey: string): Promise<VTUrlResult | null> {
  try {
    const id = encodeUrlId(url)

    // Try direct GET first (works if VT already has the URL in cache)
    let stats = extractStats(await vtGet(`/urls/${id}`, apiKey))

    // If not cached, submit it and poll the analysis
    if (!stats) {
      const submitRes = await fetch(`${BASE}/urls`, {
        method: 'POST',
        headers: {
          'x-apikey': apiKey,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `url=${encodeURIComponent(url)}`,
        signal: AbortSignal.timeout(10000),
      })
      if (!submitRes.ok) return null
      const submitData = await submitRes.json()
      const analysisId = submitData?.data?.id as string | undefined
      if (!analysisId) return null

      // Poll analysis result (VT analyses usually complete in 5–15s)
      for (let i = 0; i < 3; i++) {
        await new Promise(r => setTimeout(r, 8000))
        const analysisData = await vtGet(`/analyses/${analysisId}`, apiKey)
        const analysisStats = extractStats(analysisData)
        if (analysisStats) { stats = analysisStats; break }
      }
    }

    if (!stats) return null
    return { url, ...stats, permalink: `https://www.virustotal.com/gui/url/${id}` }
  } catch {
    return null
  }
}

export async function checkFileHash(hash: string, apiKey: string): Promise<VTFileResult | null> {
  try {
    const data = await vtGet(`/files/${hash}`, apiKey)
    const stats = extractStats(data)
    if (!stats) return null
    const attrs = (data as Record<string, unknown>).data as Record<string, unknown>
    return {
      hash,
      ...stats,
      name: ((attrs?.attributes as Record<string, unknown>)?.meaningful_name as string) ?? undefined,
    }
  } catch {
    return null
  }
}

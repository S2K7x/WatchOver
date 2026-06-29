const BASE = 'https://urlscan.io'

export interface URLScanResult {
  url: string
  score: number
  malicious: boolean
  resultUrl: string
}

export async function scanUrl(url: string, apiKey: string): Promise<URLScanResult | null> {
  try {
    // Submit scan
    const submitRes = await fetch(`${BASE}/api/v1/scan/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'API-Key': apiKey, // exact casing required by URLScan docs
      },
      body: JSON.stringify({ url, visibility: 'private' }),
      signal: AbortSignal.timeout(10000),
    })
    if (!submitRes.ok) return null
    const submitData = await submitRes.json()
    const uuid = submitData?.uuid as string | undefined
    if (!uuid) return null

    // Poll for result — 404 means still processing, 200 means done
    for (let i = 0; i < 4; i++) {
      await new Promise(r => setTimeout(r, 10000))
      const resultRes = await fetch(`${BASE}/api/v1/result/${uuid}/`, {
        signal: AbortSignal.timeout(10000),
      })
      // 404 = still scanning, 410 = deleted, anything else = error
      if (resultRes.status === 404) continue
      if (!resultRes.ok) return null

      const data = await resultRes.json()
      // verdicts.urlscan.score: -100 (legitimate) to 100 (malicious)
      const verdict = data?.verdicts?.urlscan
      if (!verdict) return null
      return {
        url,
        score: verdict.score ?? 0,
        malicious: verdict.malicious ?? false,
        resultUrl: `https://urlscan.io/result/${uuid}/`,
      }
    }
    return null
  } catch {
    return null
  }
}

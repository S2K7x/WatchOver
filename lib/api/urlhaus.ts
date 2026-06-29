const BASE = 'https://urlhaus-api.abuse.ch/v1'

export interface URLhausResult {
  url: string
  query_status: 'is_whitelisted' | 'no_results' | 'ok'
  url_status?: 'online' | 'offline' | 'unknown'
  threat?: string
  tags?: string[]
  urlhaus_reference?: string
  date_added?: string
}

export async function checkUrlhaus(url: string): Promise<URLhausResult | null> {
  try {
    const res = await fetch(`${BASE}/url/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `url=${encodeURIComponent(url)}`,
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const data = await res.json()
    if (!data?.query_status) return null
    return { url, ...data } as URLhausResult
  } catch {
    return null
  }
}

export async function checkUrlhausBulk(urls: string[]): Promise<URLhausResult[]> {
  const results = await Promise.allSettled(urls.slice(0, 10).map(u => checkUrlhaus(u)))
  return results
    .filter((r): r is PromiseFulfilledResult<URLhausResult> => r.status === 'fulfilled' && r.value !== null)
    .map(r => r.value)
}

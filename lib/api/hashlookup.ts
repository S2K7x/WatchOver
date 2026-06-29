const BASE = 'https://hashlookup.circl.lu'

export interface HashlookupResult {
  sha256: string
  found: boolean
  // true = file is known malicious
  malicious: boolean
  // true = file is in NSRL (known good software)
  knownGood: boolean
  fileName?: string
  productName?: string
  threat?: string
}

export async function lookupHash(sha256: string): Promise<HashlookupResult | null> {
  try {
    const res = await fetch(`${BASE}/lookup/sha256/${sha256}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })

    if (res.status === 404) {
      // Not in database — unknown file
      return { sha256, found: false, malicious: false, knownGood: false }
    }

    if (!res.ok) return null

    const data = await res.json()

    // KnownMalicious key present → malicious sample
    const malicious = 'KnownMalicious' in data
    // NSRL_sha256 or FileName present without KnownMalicious → known good
    const knownGood = !malicious && ('FileName' in data || 'NSRL_sha256' in data)

    return {
      sha256,
      found: true,
      malicious,
      knownGood,
      fileName: data.FileName ?? data.file_name,
      productName: data.ProductName ?? data.product_name,
      threat: malicious ? String(data.KnownMalicious) : undefined,
    }
  } catch {
    return null
  }
}

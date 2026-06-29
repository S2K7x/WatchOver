const BASE = 'https://api.abuseipdb.com/api/v2'

export interface AbuseIPDBResult {
  ip: string
  abuseConfidenceScore: number
  countryCode: string
  isTor: boolean
  totalReports: number
  lastReportedAt?: string
}

export async function checkIP(ip: string, apiKey: string): Promise<AbuseIPDBResult | null> {
  try {
    const res = await fetch(
      `${BASE}/check?ipAddress=${encodeURIComponent(ip)}&maxAgeInDays=90`,
      { headers: { Key: apiKey, Accept: 'application/json' } }
    )
    if (!res.ok) return null
    const data = await res.json()
    const d = data?.data
    if (!d) return null
    return {
      ip,
      abuseConfidenceScore: d.abuseConfidenceScore ?? 0,
      countryCode: d.countryCode ?? '',
      isTor: d.isTor ?? false,
      totalReports: d.totalReports ?? 0,
      lastReportedAt: d.lastReportedAt,
    }
  } catch {
    return null
  }
}

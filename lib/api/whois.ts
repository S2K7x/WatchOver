export interface WhoisResult {
  domain: string
  creationDate?: Date
  ageInDays?: number
  registrar?: string
  country?: string
}

export async function lookupWhois(domain: string): Promise<WhoisResult | null> {
  try {
    // Use rdap.org — free, no key required, REST API
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return { domain }

    const data = await res.json()

    let creationDate: Date | undefined
    const events: Array<{ eventAction: string; eventDate: string }> = data.events ?? []
    const reg = events.find(e => e.eventAction === 'registration')
    if (reg?.eventDate) {
      creationDate = new Date(reg.eventDate)
    }

    const ageInDays = creationDate
      ? Math.floor((Date.now() - creationDate.getTime()) / 86400000)
      : undefined

    const entities: Array<{ roles: string[]; vcardArray?: unknown[] }> = data.entities ?? []
    const registrarEntity = entities.find(e => e.roles?.includes('registrar'))
    const vcardArr = registrarEntity?.vcardArray as unknown[][] | undefined
    const registrar = vcardArr ? String(vcardArr?.[1]?.[3] ?? '') : undefined

    return { domain, creationDate, ageInDays, registrar }
  } catch {
    return { domain }
  }
}

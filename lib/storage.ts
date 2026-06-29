const KEYS = {
  virustotal: 'wov_virustotal',
  urlscan: 'wov_urlscan',
  abuseipdb: 'wov_abuseipdb',
  ai_provider: 'wov_ai_provider',
  ai_key: 'wov_ai_key',
  ai_model: 'wov_ai_model',
  ollama_url: 'wov_ollama_url',
} as const

type KeyName = keyof typeof KEYS

export function getKey(name: KeyName): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(KEYS[name])
}

export function setKey(name: KeyName, value: string): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(KEYS[name], value)
}

export function removeKey(name: KeyName): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(KEYS[name])
}

export function getAllKeys(): Record<KeyName, string | null> {
  return Object.fromEntries(
    Object.keys(KEYS).map(k => [k, getKey(k as KeyName)])
  ) as Record<KeyName, string | null>
}

'use client'

import { useEffect, useState } from 'react'
import { getKey, setKey, removeKey } from '@/lib/storage'

interface ProviderConfig {
  label: string
  needsKey: boolean
  needsUrl: boolean
  models: { value: string; label: string }[]
  defaultModel: string
  keyPlaceholder: string
}

const PROVIDERS: Record<string, ProviderConfig> = {
  none: {
    label: 'None (disable AI)',
    needsKey: false,
    needsUrl: false,
    models: [],
    defaultModel: '',
    keyPlaceholder: '',
  },
  claude: {
    label: 'Claude (Anthropic)',
    needsKey: true,
    needsUrl: false,
    models: [
      { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6 (recommended)' },
      { value: 'claude-opus-4-8', label: 'Claude Opus 4.8 (most capable)' },
      { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 (fastest)' },
    ],
    defaultModel: 'claude-sonnet-4-6',
    keyPlaceholder: 'sk-ant-...',
  },
  openai: {
    label: 'OpenAI',
    needsKey: true,
    needsUrl: false,
    models: [
      { value: 'gpt-4o-mini', label: 'GPT-4o mini (recommended)' },
      { value: 'gpt-4o', label: 'GPT-4o' },
      { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
      { value: 'o1-mini', label: 'o1-mini' },
    ],
    defaultModel: 'gpt-4o-mini',
    keyPlaceholder: 'sk-...',
  },
  gemini: {
    label: 'Google Gemini',
    needsKey: true,
    needsUrl: false,
    models: [
      { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (recommended)' },
      { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
      { value: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite (fastest)' },
    ],
    defaultModel: 'gemini-2.0-flash',
    keyPlaceholder: 'AIza...',
  },
  openrouter: {
    label: 'OpenRouter',
    needsKey: true,
    needsUrl: false,
    models: [
      { value: 'openai/gpt-4o-mini', label: 'OpenAI GPT-4o mini' },
      { value: 'anthropic/claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
      { value: 'google/gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
      { value: 'meta-llama/llama-3.1-8b-instruct', label: 'Llama 3.1 8B (free)' },
    ],
    defaultModel: 'openai/gpt-4o-mini',
    keyPlaceholder: 'sk-or-...',
  },
  ollama: {
    label: 'Ollama (local)',
    needsKey: false,
    needsUrl: true,
    models: [
      { value: 'llama3', label: 'Llama 3' },
      { value: 'llama3.1', label: 'Llama 3.1' },
      { value: 'mistral', label: 'Mistral 7B' },
      { value: 'gemma2', label: 'Gemma 2' },
      { value: 'phi3', label: 'Phi-3' },
    ],
    defaultModel: 'llama3',
    keyPlaceholder: '',
  },
}

interface FormState {
  virustotal: string
  urlscan: string
  abuseipdb: string
  ai_provider: string
  ai_key: string
  ai_model: string
  ollama_url: string
}

export default function SettingsForm() {
  const [form, setForm] = useState<FormState>({
    virustotal: '',
    urlscan: '',
    abuseipdb: '',
    ai_provider: 'none',
    ai_key: '',
    ai_model: '',
    ollama_url: 'http://localhost:11434',
  })
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setForm({
      virustotal: getKey('virustotal') ?? '',
      urlscan: getKey('urlscan') ?? '',
      abuseipdb: getKey('abuseipdb') ?? '',
      ai_provider: getKey('ai_provider') ?? 'none',
      ai_key: getKey('ai_key') ?? '',
      ai_model: getKey('ai_model') ?? '',
      ollama_url: getKey('ollama_url') ?? 'http://localhost:11434',
    })
  }, [])

  const update = (key: keyof FormState, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const handleProviderChange = (provider: string) => {
    const cfg = PROVIDERS[provider]
    update('ai_provider', provider)
    // Auto-fill default model when switching provider (only if field is empty or was a default of another provider)
    if (cfg && cfg.defaultModel) {
      update('ai_model', cfg.defaultModel)
    } else {
      update('ai_model', '')
    }
  }

  const handleSave = () => {
    const keys: (keyof FormState)[] = ['virustotal', 'urlscan', 'abuseipdb', 'ai_provider', 'ai_key', 'ai_model', 'ollama_url']
    for (const k of keys) {
      if (form[k]) {
        setKey(k as Parameters<typeof setKey>[0], form[k])
      } else {
        removeKey(k as Parameters<typeof removeKey>[0])
      }
    }
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const clearAll = () => {
    const keys: (keyof FormState)[] = ['virustotal', 'urlscan', 'abuseipdb', 'ai_provider', 'ai_key', 'ai_model', 'ollama_url']
    keys.forEach(k => removeKey(k as Parameters<typeof removeKey>[0]))
    setForm({ virustotal: '', urlscan: '', abuseipdb: '', ai_provider: 'none', ai_key: '', ai_model: '', ollama_url: 'http://localhost:11434' })
  }

  const TextField = ({ label, name, placeholder, type = 'text', hint }: {
    label: string; name: keyof FormState; placeholder?: string; type?: string; hint?: string
  }) => (
    <div className="space-y-1.5">
      <label className="text-zinc-300 text-sm font-medium">{label}</label>
      {hint && <p className="text-zinc-600 text-xs">{hint}</p>}
      <input
        type={type}
        value={form[name]}
        onChange={e => update(name, e.target.value)}
        placeholder={placeholder}
        className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-200 text-sm placeholder-zinc-600
          focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 transition-colors"
      />
    </div>
  )

  const cfg = PROVIDERS[form.ai_provider] ?? PROVIDERS.none

  return (
    <div className="space-y-8 max-w-xl">
      {/* Threat Intel APIs */}
      <section className="space-y-4">
        <div>
          <h2 className="text-zinc-200 font-semibold text-base">Threat Intelligence</h2>
          <p className="text-zinc-500 text-xs mt-0.5">Keys are stored locally in your browser only.</p>
        </div>
        <TextField label="VirusTotal API Key" name="virustotal" placeholder="VT API key..." hint="URL + file hash reputation" />
        <TextField label="URLScan.io API Key" name="urlscan" placeholder="URLScan API key..." hint="Live URL scanning" />
        <TextField label="AbuseIPDB API Key" name="abuseipdb" placeholder="AbuseIPDB API key..." hint="IP reputation lookup" />
      </section>

      {/* AI Provider */}
      <section className="space-y-4">
        <div>
          <h2 className="text-zinc-200 font-semibold text-base">AI Verdict Engine</h2>
          <p className="text-zinc-500 text-xs mt-0.5">Powers the correlation analysis and plain-language explanation.</p>
        </div>

        {/* Provider selector */}
        <div className="space-y-1.5">
          <label className="text-zinc-300 text-sm font-medium">Provider</label>
          <select
            value={form.ai_provider}
            onChange={e => handleProviderChange(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-200 text-sm
              focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 transition-colors"
          >
            {Object.entries(PROVIDERS).map(([value, p]) => (
              <option key={value} value={value}>{p.label}</option>
            ))}
          </select>
        </div>

        {/* API Key — shown for providers that need one */}
        {cfg.needsKey && (
          <TextField
            label="API Key"
            name="ai_key"
            type="password"
            placeholder={cfg.keyPlaceholder}
          />
        )}

        {/* Model selector — shown for all active providers */}
        {form.ai_provider !== 'none' && (
          <div className="space-y-1.5">
            <label className="text-zinc-300 text-sm font-medium">Model</label>
            {cfg.models.length > 0 && (
              <select
                value={form.ai_model || cfg.defaultModel}
                onChange={e => update('ai_model', e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-200 text-sm
                  focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 transition-colors mb-2"
              >
                {cfg.models.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            )}
            {/* Always show text input for custom model override */}
            <input
              type="text"
              value={form.ai_model}
              onChange={e => update('ai_model', e.target.value)}
              placeholder={`Custom model ID (e.g. ${cfg.defaultModel || 'model-name'})`}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-200 text-sm placeholder-zinc-600
                focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 transition-colors font-mono text-xs"
            />
            <p className="text-zinc-600 text-xs">Select from the list or type a custom model ID above.</p>
          </div>
        )}

        {/* Ollama URL */}
        {cfg.needsUrl && (
          <TextField label="Ollama URL" name="ollama_url" placeholder="http://localhost:11434" />
        )}
      </section>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <button
          onClick={handleSave}
          className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium transition-colors"
        >
          {saved ? '✓ Saved' : 'Save Settings'}
        </button>
        <button
          onClick={clearAll}
          className="px-5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-sm transition-colors border border-zinc-700"
        >
          Clear All
        </button>
      </div>

      <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 text-xs space-y-1">
        <p>All keys are stored in <code className="text-zinc-400">localStorage</code> — your browser only, never sent to any server except the API you configure.</p>
        <p>If no keys are set, the corresponding module will be skipped. Analysis still runs with all available modules.</p>
      </div>
    </div>
  )
}

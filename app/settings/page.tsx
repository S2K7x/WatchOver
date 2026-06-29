import SettingsForm from '@/components/SettingsForm'
import DiagnosticsPanel from '@/components/DiagnosticsPanel'

export default function SettingsPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-10">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>Settings</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>Configure API keys for threat intelligence and AI analysis.</p>
      </div>

      <SettingsForm />

      <div style={{ borderTop: '1px solid var(--border)' }} />

      <div className="rounded-2xl p-6 glass">
        <DiagnosticsPanel />
      </div>
    </div>
  )
}

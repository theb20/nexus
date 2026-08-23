import { useEffect, useState } from 'react'
import type { LlmProviderId, SettingsSnapshot } from '@shared/types/settings'

const PROVIDER_LABELS: Record<LlmProviderId, string> = {
  anthropic: 'Claude (Anthropic)',
  openai: 'GPT (OpenAI)',
  gemini: 'Gemini (Google)'
}

const PROVIDERS: LlmProviderId[] = ['anthropic', 'openai', 'gemini']

export function SettingsScreen() {
  const [snapshot, setSnapshot] = useState<SettingsSnapshot | null>(null)
  const [apiKeyDrafts, setApiKeyDrafts] = useState<Partial<Record<LlmProviderId, string>>>({})
  const [testResult, setTestResult] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    window.nexus.settings.getSnapshot().then(setSnapshot)
  }, [])

  if (!snapshot) return <div className="settings">Chargement…</div>

  return (
    <div className="settings">
      <h2>Fournisseur IA</h2>
      {PROVIDERS.map((p) => (
        <div key={p} className="settings__provider">
          <label>
            <input
              type="radio"
              name="activeProvider"
              checked={snapshot.activeProvider === p}
              onChange={async () => setSnapshot(await window.nexus.settings.setActiveProvider(p))}
            />
            {PROVIDER_LABELS[p]}
            {snapshot.configuredProviders[p] ? ' ✓' : ''}
          </label>
          <div className="settings__key-row">
            <input
              type="password"
              placeholder="Clé API"
              value={apiKeyDrafts[p] ?? ''}
              onChange={(e) => setApiKeyDrafts((d) => ({ ...d, [p]: e.target.value }))}
            />
            <button
              type="button"
              onClick={async () => {
                const key = apiKeyDrafts[p]
                if (!key) return
                await window.nexus.settings.setApiKey(p, key)
                // Saving a key means "use this one" - avoids the confusing
                // state where a key is saved but no provider is active yet.
                setSnapshot(await window.nexus.settings.setActiveProvider(p))
              }}
            >
              Enregistrer
            </button>
            <button
              type="button"
              disabled={testing}
              onClick={async () => {
                setTesting(true)
                setTestResult(null)
                const result = await window.nexus.settings.testConnection(p)
                setTestResult(result.ok ? 'Connexion réussie ✓' : `Échec : ${result.error}`)
                setTesting(false)
              }}
            >
              Tester
            </button>
          </div>
        </div>
      ))}
      {testResult && <p className="settings__test-result">{testResult}</p>}
    </div>
  )
}

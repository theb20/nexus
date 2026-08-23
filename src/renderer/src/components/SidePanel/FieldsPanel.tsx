import { useState } from 'react'
import type { ExtractedPage } from '@shared/types/pageModel'

export function FieldsPanel() {
  const [page, setPage] = useState<ExtractedPage | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [filling, setFilling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const scan = async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const result = await window.nexus.page.extractActiveTab()
      setPage(result)
      setValues({})
      setSelected({})
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  const suggest = async (): Promise<void> => {
    if (!page) return
    setSuggesting(true)
    setError(null)
    try {
      const suggestions = await window.nexus.llm.suggestFields(page)
      const nextValues: Record<string, string> = {}
      const nextSelected: Record<string, boolean> = {}
      for (const s of suggestions) {
        if (!s.value) continue
        nextValues[s.fieldId] = s.value
        nextSelected[s.fieldId] = true
      }
      setValues(nextValues)
      setSelected(nextSelected)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSuggesting(false)
    }
  }

  const fill = async (): Promise<void> => {
    const toApply = Object.entries(values)
      .filter(([id, value]) => selected[id] && value.trim().length > 0)
      .map(([fieldId, value]) => ({ fieldId, value }))
    if (toApply.length === 0) return

    setFilling(true)
    setError(null)
    try {
      await window.nexus.page.fillActiveTab(toApply)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setFilling(false)
    }
  }

  const hasSuggestions = Object.keys(values).length > 0

  return (
    <div className="fieldspanel">
      <div className="fieldspanel__actions">
        <button type="button" onClick={scan} disabled={loading}>
          {loading ? 'Analyse en cours…' : 'Scanner cette page'}
        </button>
        {page && (
          <button type="button" onClick={suggest} disabled={suggesting}>
            {suggesting ? 'Suggestion en cours…' : "Suggérer avec l'IA"}
          </button>
        )}
        {hasSuggestions && (
          <button type="button" onClick={fill} disabled={filling}>
            {filling ? 'Remplissage…' : 'Remplir la page'}
          </button>
        )}
      </div>
      {error && <p className="chatpanel__error">{error}</p>}
      {page && (
        <div className="fieldspanel__list">
          <p className="fieldspanel__meta">
            {page.fields.length} champ(s) détecté(s) — {page.title || page.url}
          </p>
          {page.fields.map((f) => (
            <div key={f.id} className="fieldspanel__field">
              <div className="fieldspanel__field-header">
                <span className="fieldspanel__label">{f.label || '(sans label)'}</span>
                <span className="fieldspanel__type">{f.type}</span>
              </div>
              {values[f.id] !== undefined ? (
                <div className="fieldspanel__suggestion">
                  <input
                    type="checkbox"
                    checked={selected[f.id] ?? false}
                    onChange={(e) => setSelected((s) => ({ ...s, [f.id]: e.target.checked }))}
                  />
                  <input
                    type="text"
                    className="fieldspanel__suggestion-input"
                    value={values[f.id]}
                    onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
                  />
                </div>
              ) : (
                <span className="fieldspanel__value">{f.value || '—'}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

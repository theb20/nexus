import { useEffect, useState } from 'react'
import type { DownloadItemInfo } from '@shared/types/downloads'

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 Mo'
  const mb = bytes / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} Mo` : `${(bytes / 1024).toFixed(0)} Ko`
}

const STATE_LABELS: Record<DownloadItemInfo['state'], string> = {
  progressing: 'En cours',
  paused: 'En pause',
  completed: 'Terminé',
  cancelled: 'Annulé',
  interrupted: 'Interrompu'
}

export function DownloadsPanel() {
  const [downloads, setDownloads] = useState<DownloadItemInfo[]>([])

  useEffect(() => {
    window.nexus.downloads.list().then(setDownloads)
    return window.nexus.downloads.onUpdated(setDownloads)
  }, [])

  return (
    <div className="fieldspanel">
      {downloads.length === 0 && <p className="chatpanel__empty">Aucun téléchargement.</p>}
      {downloads.map((d) => {
        const progress = d.totalBytes > 0 ? Math.round((d.receivedBytes / d.totalBytes) * 100) : 0
        return (
          <div key={d.id} className="fieldspanel__field">
            <div className="fieldspanel__field-header">
              <span className="fieldspanel__label">{d.filename}</span>
              <span className="fieldspanel__type">{STATE_LABELS[d.state]}</span>
            </div>
            {d.state === 'progressing' || d.state === 'paused' ? (
              <>
                <div style={{ background: '#333', borderRadius: 4, height: 6, overflow: 'hidden' }}>
                  <div style={{ width: `${progress}%`, background: '#6c8cff', height: '100%' }} />
                </div>
                <span className="fieldspanel__value">
                  {formatBytes(d.receivedBytes)} / {formatBytes(d.totalBytes)}
                </span>
              </>
            ) : (
              <span className="fieldspanel__value">{formatBytes(d.totalBytes)}</span>
            )}
            <div className="fieldspanel__actions" style={{ flexDirection: 'row', marginTop: 6 }}>
              {d.state === 'progressing' && (
                <button type="button" onClick={() => window.nexus.downloads.pause(d.id)}>
                  Pause
                </button>
              )}
              {d.state === 'paused' && (
                <button type="button" onClick={() => window.nexus.downloads.resume(d.id)}>
                  Reprendre
                </button>
              )}
              {(d.state === 'progressing' || d.state === 'paused') && (
                <button type="button" onClick={() => window.nexus.downloads.cancel(d.id)}>
                  Annuler
                </button>
              )}
              {d.state === 'completed' && (
                <>
                  <button type="button" onClick={() => window.nexus.downloads.openFile(d.id)}>
                    Ouvrir
                  </button>
                  <button type="button" onClick={() => window.nexus.downloads.showInFolder(d.id)}>
                    Afficher dans le dossier
                  </button>
                </>
              )}
              <button type="button" onClick={() => window.nexus.downloads.remove(d.id)}>
                Retirer de la liste
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

import type { TabState } from '@shared/types/tabs'

interface Props {
  activeTab: TabState | null
}

export function NavControls({ activeTab }: Props) {
  if (!activeTab) return <div className="navcontrols" />

  return (
    <div className="navcontrols">
      <button
        type="button"
        disabled={!activeTab.canGoBack}
        onClick={() => window.nexus.tabs.goBack(activeTab.id)}
        aria-label="Précédent"
      >
        ←
      </button>
      <button
        type="button"
        disabled={!activeTab.canGoForward}
        onClick={() => window.nexus.tabs.goForward(activeTab.id)}
        aria-label="Suivant"
      >
        →
      </button>
      <button
        type="button"
        onClick={() => window.nexus.tabs.reload(activeTab.id)}
        aria-label="Recharger"
      >
        ⟳
      </button>
      <button type="button" onClick={() => window.nexus.page.zoomOut()} aria-label="Zoom arrière">
        −
      </button>
      <button type="button" onClick={() => window.nexus.page.zoomReset()} aria-label="Réinitialiser le zoom">
        ⊙
      </button>
      <button type="button" onClick={() => window.nexus.page.zoomIn()} aria-label="Zoom avant">
        +
      </button>
    </div>
  )
}

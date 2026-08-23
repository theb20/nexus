import { useEffect, useState } from 'react'
import type { TabState } from '@shared/types/tabs'

interface Props {
  activeTab: TabState | null
}

export function AddressBar({ activeTab }: Props) {
  const [value, setValue] = useState(activeTab?.url ?? '')

  useEffect(() => {
    setValue(activeTab?.url ?? '')
    // Only resync from the tab's real URL when the active tab identity or
    // its URL changes (e.g. navigation) - not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab?.id, activeTab?.url])

  if (!activeTab) return <div className="addressbar" />

  return (
    <form
      className="addressbar"
      onSubmit={(e) => {
        e.preventDefault()
        window.nexus.tabs.navigate(activeTab.id, value)
      }}
    >
      <input
        id="nexus-address-input"
        className="addressbar__input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        spellCheck={false}
      />
    </form>
  )
}

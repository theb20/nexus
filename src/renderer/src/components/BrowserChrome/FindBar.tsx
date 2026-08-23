import { useEffect, useState, type KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import { popoverVariants } from '../../motion/variants'

interface Props {
  onClose: () => void
}

export function FindBar({ onClose }: Props) {
  const [text, setText] = useState('')
  const [result, setResult] = useState<{ activeMatchOrdinal: number; matches: number } | null>(null)

  useEffect(() => {
    return window.nexus.page.onFindResult(setResult)
  }, [])

  useEffect(() => {
    if (text) window.nexus.page.findInPage(text)
    else setResult(null)
  }, [text])

  useEffect(() => {
    return () => {
      window.nexus.page.stopFindInPage()
    }
  }, [])

  return (
    <motion.div {...popoverVariants} className="findbar">
      <input
        autoFocus
        className="findbar__input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Rechercher dans la page…"
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Escape') onClose()
        }}
      />
      <span className="findbar__count">
        {result ? `${result.activeMatchOrdinal}/${result.matches}` : ''}
      </span>
      <button type="button" onClick={onClose} aria-label="Fermer la recherche">
        ×
      </button>
    </motion.div>
  )
}

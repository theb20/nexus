import { motion } from 'framer-motion'
import { overlayVariants, modalVariants } from '../../motion/variants'
import type { SubmitAttempt } from '@shared/types/submit'

interface Props {
  attempt: SubmitAttempt
  onConfirm: () => void
  onCancel: () => void
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

export function SubmitConfirmDialog({ attempt, onConfirm, onCancel }: Props) {
  return (
    <motion.div {...overlayVariants} className="submitdialog__overlay">
      <motion.div {...modalVariants} className="submitdialog" role="alertdialog" aria-modal="true">
        <h3>Confirmer l&apos;envoi</h3>
        <p>
          Nexus veut cliquer sur <strong>{attempt.label}</strong> sur{' '}
          <strong>{hostnameOf(attempt.url)}</strong>.
        </p>
        <p className="submitdialog__hint">
          Cette action soumettra votre candidature sur le site. Nexus ne l&apos;enverra jamais sans
          votre confirmation explicite.
        </p>
        <div className="submitdialog__actions">
          <button type="button" onClick={onCancel}>
            Annuler
          </button>
          <button type="button" className="submitdialog__confirm" onClick={onConfirm}>
            Confirmer et envoyer
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

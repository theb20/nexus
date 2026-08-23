import { AnimatePresence, motion } from 'framer-motion'
import { useToastStore } from '../../state/toastStore'
import { toastVariants } from '../../motion/variants'

export function ToastStack() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)

  return (
    <div className="toaststack">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            {...toastVariants}
            className={`toast toast--${toast.variant}`}
            onClick={() => {
              if (!toast.action) dismiss(toast.id)
            }}
          >
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="toast__action"
                onClick={(e) => {
                  e.stopPropagation()
                  toast.action?.onClick()
                  dismiss(toast.id)
                }}
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useApp } from '../state/AppContext'

export function Toasts() {
  const { toasts, dismissToast } = useApp()
  return (
    <div className="toast-stack" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            className={`toast toast--${toast.tone}`}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="toast__dot" aria-hidden="true" />
            <span>{toast.message}</span>
            <button
              type="button"
              className="toast__close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss message"
            >
              <X size={13} strokeWidth={1.8} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

import { motion } from 'motion/react'
import { X } from 'lucide-react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { useFocusTrap } from '../lib/useFocusTrap'

interface ModalProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  label: string
}

export function Modal({ open, onClose, children, className = '', label }: ModalProps) {
  const ref = useFocusTrap<HTMLDivElement>(open, onClose)
  if (!open) return null
  return createPortal(
    <div className="modal-layer">
      <motion.div
        className="modal-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
        onMouseDown={onClose}
      />
      <motion.div
        ref={ref}
        className={`modal-panel ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </div>,
    document.body
  )
}

interface DrawerProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  label: string
}

export function Drawer({ open, onClose, children, label }: DrawerProps) {
  const ref = useFocusTrap<HTMLDivElement>(open, onClose)
  if (!open) return null
  return createPortal(
    <div className="drawer-layer">
      <motion.div
        className="drawer-scrim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
        onMouseDown={onClose}
      />
      <motion.aside
        ref={ref}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        initial={{ x: 48, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.aside>
    </div>,
    document.body
  )
}

export function CloseButton({ onClick, label = 'Close' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="icon-btn" onClick={onClick} aria-label={label}>
      <X size={16} strokeWidth={1.7} />
    </button>
  )
}

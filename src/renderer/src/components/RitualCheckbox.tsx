import { motion, AnimatePresence } from 'motion/react'

interface CheckboxProps {
  checked: boolean
  skipped?: boolean
  onChange: (checked: boolean) => void
  label: string
}

const BURST = [
  { x: 15, y: -4 },
  { x: 12, y: 11 },
  { x: 0, y: 16 },
  { x: -12, y: 10 },
  { x: -15, y: -3 },
  { x: -7, y: -14 }
]

export function RitualCheckbox({ checked, skipped, onChange, label }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={`ritual-check${checked ? ' ritual-check--done' : ''}${
        skipped ? ' ritual-check--skipped' : ''
      }`}
      onClick={(event) => {
        event.stopPropagation()
        onChange(!checked)
      }}
    >
      <span className="ritual-check__disc" aria-hidden="true" />
      <svg className="ritual-check__mark" viewBox="0 0 24 24" aria-hidden="true">
        {skipped && !checked ? (
          <motion.path
            d="M7 12h10"
            initial={false}
            animate={{ pathLength: 1 }}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ) : (
          <motion.path
            d="M6 12.4l3.8 3.8L18 7.6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
            transition={{ duration: 0.26, ease: [0.32, 0.72, 0.3, 1] }}
          />
        )}
      </svg>
      <AnimatePresence>
        {checked && (
          <span className="ritual-check__burst" aria-hidden="true">
            {BURST.map((point, index) => (
              <motion.span
                key={index}
                initial={{ x: 0, y: 0, opacity: 0.85, scale: 1 }}
                animate={{ x: point.x, y: point.y, opacity: 0, scale: 0.3 }}
                transition={{ duration: 0.48, delay: index * 0.012, ease: 'easeOut' }}
              />
            ))}
          </span>
        )}
      </AnimatePresence>
    </button>
  )
}

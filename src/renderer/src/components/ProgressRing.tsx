import { motion, useReducedMotion } from 'motion/react'

interface ProgressRingProps {
  completed: number
  total: number
  size?: number
}

export function ProgressRing({ completed, total, size = 88 }: ProgressRingProps) {
  const reduce = useReducedMotion()
  const stroke = 5
  const radius = (size - stroke * 2 - 8) / 2
  const circumference = 2 * Math.PI * radius
  const ratio = total === 0 ? 0 : completed / total
  const offset = circumference * (1 - ratio)
  return (
    <div
      className="progress-ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${completed} of ${total} rituals completed`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--ring-track)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={
            reduce
              ? { duration: 0 }
              : { type: 'spring', stiffness: 70, damping: 18, mass: 0.9 }
          }
          style={{ rotate: -90, transformOrigin: 'center' }}
        />
      </svg>
      <span className="progress-ring__label tabular" aria-hidden="true">
        <strong>{completed}</strong>
        <span>/{total}</span>
      </span>
    </div>
  )
}

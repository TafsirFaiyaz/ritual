interface MarkProps {
  size?: number
  className?: string
  title?: string
}

/** The Ritual mark: a cream tile, a vermilion sun, and an ink-soft check. */
export function Mark({ size = 24, className, title }: MarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect x="1.5" y="1.5" width="61" height="61" rx="15" fill="#F7F0E2" />
      <rect x="2" y="2" width="60" height="60" rx="14.5" stroke="#E3D6C2" strokeWidth="1.5" />
      <g stroke="#E2542C" strokeWidth="2.1" strokeLinecap="round">
        <path d="M32 7.5v4.2" />
        <path d="M32 52.3v4.2" />
        <path d="M7.5 31.5h4.2" />
        <path d="M52.3 31.5h4.2" />
        <path d="M14.8 14.3l3 3" />
        <path d="M46.2 45.7l3 3" />
        <path d="M49.2 14.3l-3 3" />
        <path d="M17.8 45.7l-3 3" />
      </g>
      <circle cx="32" cy="31.5" r="13.2" fill="#E2542C" />
      <path
        d="M25.5 32.2l5 5.2 10-12.4"
        stroke="#FBF8F2"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

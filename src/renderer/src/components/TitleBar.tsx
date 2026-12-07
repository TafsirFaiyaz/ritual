import { useEffect, useState } from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
import type { AppRoute } from '@shared/ipc'
import { buildDayView } from '@shared/today'
import { useApp } from '../state/AppContext'
import { longDate } from '../lib/format'
import { Mark } from './Mark'

interface TitleBarProps {
  route: AppRoute
  onNavigate: (route: AppRoute) => void
  minimal?: boolean
}

export function TitleBar({ route, onNavigate, minimal = false }: TitleBarProps) {
  const { snapshot, now } = useApp()
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let active = true
    void window.ritual.windowIsMaximized().then((value) => {
      if (active) setMaximized(value)
    })
    const off = window.ritual.onWindowState((event) => setMaximized(event.maximized))
    return () => {
      active = false
      off()
    }
  }, [])

  const view = snapshot
    ? buildDayView(snapshot.rituals, snapshot.completions, now)
    : null
  const progress = view
    ? view.total === 0
      ? 'a fresh page'
      : `${view.completed} of ${view.total} kept`
    : 'gathering your day'

  return (
    <header className={`titlebar${minimal ? ' titlebar--minimal' : ''}`}>
      <button
        type="button"
        className="titlebar__brand"
        onClick={() => onNavigate('today')}
        aria-label="Ritual — open Today"
      >
        <Mark size={18} />
        <span className="titlebar__wordmark">Ritual</span>
      </button>

      <div className="titlebar__meta">
        {minimal ? (
          <span>A quieter way to keep your promises</span>
        ) : (
          <>
            <span>{longDate(now)}</span>
            <span className="dot" aria-hidden="true" />
            <strong>{progress}</strong>
            {route !== 'today' && (
              <>
                <span className="dot" aria-hidden="true" />
                <span className="titlebar__route">{route}</span>
              </>
            )}
          </>
        )}
      </div>

      <div className="titlebar__controls">
        <button
          type="button"
          className="window-btn"
          onClick={() => void window.ritual.windowMinimize()}
          aria-label="Minimize"
          title="Minimize"
        >
          <Minus size={15} strokeWidth={1.6} />
        </button>
        <button
          type="button"
          className="window-btn"
          onClick={() => {
            void window.ritual.windowToggleMaximize().then(setMaximized)
          }}
          aria-label={maximized ? 'Restore window' : 'Maximize window'}
          title={maximized ? 'Restore' : 'Maximize'}
        >
          {maximized ? <Copy size={13} strokeWidth={1.6} /> : <Square size={12} strokeWidth={1.6} />}
        </button>
        <button
          type="button"
          className="window-btn window-btn--close"
          onClick={() => void window.ritual.windowClose()}
          aria-label="Close"
          title="Close"
        >
          <X size={15} strokeWidth={1.6} />
        </button>
      </div>
    </header>
  )
}

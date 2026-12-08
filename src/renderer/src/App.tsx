import { useCallback, useEffect, useState } from 'react'
import type { AppRoute } from '@shared/ipc'
import { AppProvider, useApp } from './state/AppContext'
import { TitleBar } from './components/TitleBar'
import { Sidebar } from './components/Sidebar'
import { Mark } from './components/Mark'
import { Toasts } from './components/Toasts'
import { ConfirmDialog } from './components/ConfirmDialog'
import { QuickAdd } from './components/QuickAdd'
import { RitualEditor } from './components/RitualEditor'
import { ReminderToast } from './components/ReminderToast'
import { AlarmRing } from './components/AlarmRing'
import { Today } from './screens/Today'
import { Rituals } from './screens/Rituals'
import { Journal } from './screens/Journal'
import { Library } from './screens/Library'
import { Stash } from './screens/Stash'
import { Alarms } from './screens/Alarms'
import { History } from './screens/History'
import { Settings } from './screens/Settings'
import { Onboarding } from './screens/Onboarding'

const ROUTE_TITLES: Record<AppRoute, string> = {
  today: 'Today',
  rituals: 'Rituals',
  journal: 'Journal',
  library: 'Library',
  stash: 'Stash',
  alarms: 'Alarms',
  history: 'History',
  settings: 'Settings'
}

function Splash() {
  return (
    <div className="splash">
      <div className="splash__inner">
        <div className="splash__mark">
          <Mark size={46} />
        </div>
        <p className="splash__text">Ritual</p>
      </div>
    </div>
  )
}

function Fatal({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="fatal">
      <div className="fatal__card">
        <Mark size={40} />
        <h1>Ritual could not open its data.</h1>
        <p>{message}</p>
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  )
}

function AppFrame() {
  const {
    snapshot,
    status,
    error,
    refresh,
    highlightId,
    setHighlightId,
    openQuickAdd,
    dismissReminder
  } = useApp()
  const [route, setRoute] = useState<AppRoute>('today')

  const navigate = useCallback((next: AppRoute) => setRoute(next), [])

  const settings = snapshot?.settings
  const themePreference = settings?.theme
  const accent = settings?.accent
  const reduceMotion = settings?.reduceMotion

  useEffect(() => {
    if (!themePreference) return
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = (): void => {
      const resolved =
        themePreference === 'system' ? (query.matches ? 'dark' : 'light') : themePreference
      document.documentElement.dataset.theme = resolved
      if (accent) document.documentElement.dataset.accent = accent
      document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false'
    }
    apply()
    if (themePreference !== 'system') return
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [themePreference, accent, reduceMotion])

  useEffect(() => {
    const onboarding = snapshot ? !snapshot.settings.onboardingComplete : false
    document.title = onboarding ? 'Ritual — Welcome' : `Ritual — ${ROUTE_TITLES[route]}`
  }, [route, snapshot])

  useEffect(() => {
    const offSmoke = window.ritual.onSmokeConfigure((event) => {
      if (event.route !== 'onboarding') setRoute(event.route)
    })
    const offQuickAdd = window.ritual.onQuickAdd(() => openQuickAdd())
    const offOpen = window.ritual.onOpenRitual((event) => {
      setRoute('today')
      if (event.ritualId) setHighlightId(event.ritualId)
      dismissReminder()
    })
    return () => {
      offSmoke()
      offQuickAdd()
      offOpen()
    }
  }, [openQuickAdd, setHighlightId, dismissReminder])

  useEffect(() => {
    const handle = (event: KeyboardEvent): void => {
      const mod = event.metaKey || event.ctrlKey
      if (!mod || event.altKey) return
      const routes: Record<string, AppRoute> = {
        '1': 'today',
        '2': 'rituals',
        '3': 'journal',
        '4': 'library',
        '5': 'stash',
        '6': 'alarms',
        '7': 'history',
        '8': 'settings'
      }
      const next = routes[event.key]
      if (next) {
        event.preventDefault()
        setRoute(next)
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])

  useEffect(() => {
    if (!highlightId || route !== 'today') return
    const scrollTimer = window.setTimeout(() => {
      document
        .getElementById(`ritual-${highlightId}`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 180)
    const clearTimer = window.setTimeout(() => setHighlightId(null), 3200)
    return () => {
      window.clearTimeout(scrollTimer)
      window.clearTimeout(clearTimer)
    }
  }, [highlightId, route, setHighlightId])

  const onboarding = snapshot ? !snapshot.settings.onboardingComplete : false

  return (
    <div className="app">
      <TitleBar route={route} onNavigate={navigate} minimal={onboarding} />

      {!snapshot ? (
        status === 'error' && error ? (
          <Fatal message={error} onRetry={() => void refresh()} />
        ) : (
          <Splash />
        )
      ) : onboarding ? (
        <div className="onboarding-shell">
          <Onboarding onFinished={() => setRoute('today')} />
        </div>
      ) : (
        <div className="app-body">
          <Sidebar route={route} onNavigate={navigate} />
          <main className="canvas-scroll" key={route}>
            <div className={`canvas${route === 'settings' ? ' canvas--settings' : ''}`}>
              {route === 'today' && <Today onNavigate={navigate} />}
              {route === 'rituals' && <Rituals />}
              {route === 'journal' && <Journal />}
              {route === 'library' && <Library />}
              {route === 'stash' && <Stash />}
              {route === 'alarms' && <Alarms />}
              {route === 'history' && <History onNavigateToday={() => navigate('today')} />}
              {route === 'settings' && <Settings />}
            </div>
          </main>
        </div>
      )}

      <QuickAdd />
      <RitualEditor />
      <ConfirmDialog />
      <Toasts />
      <ReminderToast
        onCreate={(ritualId) => {
          setRoute('today')
          if (ritualId) setHighlightId(ritualId)
        }}
      />
      <AlarmRing />
    </div>
  )
}

export function App() {
  return (
    <AppProvider>
      <AppFrame />
    </AppProvider>
  )
}

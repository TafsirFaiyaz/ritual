import { addDays, format, startOfDay } from 'date-fns'
import {
  AlarmClock,
  BookMarked,
  Boxes,
  CalendarDays,
  Flame,
  ListChecks,
  NotebookPen,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sun
} from 'lucide-react'
import type { AppRoute } from '@shared/ipc'
import { formatTime12, toDateKey } from '@shared/date'
import { nextAlarm } from '@shared/alarms'
import { computeOverallStreak } from '@shared/streaks'
import { useApp } from '../state/AppContext'

interface SidebarProps {
  route: AppRoute
  onNavigate: (route: AppRoute) => void
}

const NAV: Array<{ route: AppRoute; label: string; icon: typeof Sun; shortcut: string }> = [
  { route: 'today', label: 'Today', icon: Sun, shortcut: '1' },
  { route: 'rituals', label: 'Rituals', icon: ListChecks, shortcut: '2' },
  { route: 'journal', label: 'Journal', icon: NotebookPen, shortcut: '3' },
  { route: 'library', label: 'Library', icon: BookMarked, shortcut: '4' },
  { route: 'stash', label: 'Stash', icon: Boxes, shortcut: '5' },
  { route: 'alarms', label: 'Alarms', icon: AlarmClock, shortcut: '6' },
  { route: 'history', label: 'History', icon: CalendarDays, shortcut: '7' },
  { route: 'settings', label: 'Settings', icon: SlidersHorizontal, shortcut: '8' }
]

export function Sidebar({ route, onNavigate }: SidebarProps) {
  const { snapshot, now, openEditor } = useApp()
  const streak = snapshot ? computeOverallStreak(snapshot.completions, now) : 0
  const upcoming = snapshot ? nextAlarm(snapshot.alarms, now) : null

  const completedKeys = new Set(
    snapshot?.completions.filter((record) => record.completedAt).map((record) => record.dateKey) ?? []
  )
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(startOfDay(now), index - 6)
    return completedKeys.has(toDateKey(date))
  })

  return (
    <aside className="sidebar" aria-label="Primary">
      <p className="sidebar__eyebrow">Your day</p>
      <nav className="nav">
        {NAV.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.route}
              type="button"
              className="nav__item"
              aria-current={route === item.route ? 'page' : undefined}
              onClick={() => onNavigate(item.route)}
            >
              <Icon size={16} strokeWidth={1.7} />
              <span>{item.label}</span>
              <span className="nav__shortcut" aria-hidden="true">
                ⌘{item.shortcut}
              </span>
            </button>
          )
        })}
      </nav>

      <button type="button" className="sidebar__new" onClick={() => openEditor(null)}>
        <Plus size={15} strokeWidth={1.9} />
        <span>New ritual</span>
        <kbd>⌘N</kbd>
      </button>

      <div className="sidebar__spacer" />

      <button
        type="button"
        className="streak-card"
        onClick={() => onNavigate('history')}
        aria-label={`${streak} day streak — open History`}
      >
        <span className="streak-card__head">
          <Flame size={13} strokeWidth={1.8} />
          Current streak
        </span>
        <span className="streak-card__number">
          <strong>{streak}</strong>
          <span>{streak === 1 ? 'day' : 'days'}</span>
        </span>
        <span className="streak-card__meter" aria-hidden="true">
          {week.map((filled, index) => (
            <i key={index} data-filled={filled ? 'true' : 'false'} />
          ))}
        </span>
      </button>

      <div className="sidebar__timer">
        <span>Local time</span>
        <strong className="tabular">{format(now, 'h:mm a')}</strong>
      </div>

      <button
        type="button"
        className="sidebar__alarm"
        onClick={() => onNavigate('alarms')}
        aria-label={
          upcoming
            ? `Next alarm at ${formatTime12(upcoming.alarm.time)} — open Alarms`
            : 'No alarms set — open Alarms'
        }
      >
        <AlarmClock size={12} strokeWidth={1.9} aria-hidden="true" />
        <span>{upcoming ? formatTime12(upcoming.alarm.time) : 'No alarms'}</span>
      </button>

      <div className="sidebar__foot">
        <ShieldCheck size={11} strokeWidth={1.8} />
        <span>Saved on this device only</span>
      </div>
    </aside>
  )
}

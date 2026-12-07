import { AnimatePresence } from 'motion/react'
import {
  BellOff,
  CheckCheck,
  ChevronRight,
  Coffee,
  Moon,
  Plus,
  Sparkles,
  Sun
} from 'lucide-react'
import type { AppRoute } from '@shared/ipc'
import { formatTime12 } from '@shared/date'
import { isWithinQuietHours } from '@shared/reminders'
import { buildDayView } from '@shared/today'
import type { TimeOfDay } from '@shared/types'
import { useApp } from '../state/AppContext'
import {
  defaultSectionFor,
  greeting,
  greetingLine,
  longDate,
  shortDate
} from '../lib/format'
import { ProgressRing } from '../components/ProgressRing'
import { RitualRow } from '../components/RitualRow'

const SECTION_ICONS: Record<TimeOfDay, typeof Sun> = {
  morning: Coffee,
  afternoon: Sun,
  evening: Moon,
  anytime: Sparkles
}

export function Today({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const { snapshot, now, today, openQuickAdd, updateSettings } = useApp()
  if (!snapshot) return null

  const view = buildDayView(snapshot.rituals, snapshot.completions, now)
  const sections = view.sections.filter((section) => section.rituals.length > 0)
  const paused = snapshot.settings.remindersPaused
  const quiet = isWithinQuietHours(now, snapshot.settings.quietHours)
  const allDone = view.total > 0 && view.completed === view.total
  const currentSection = defaultSectionFor(now)

  return (
    <div className="today">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">
            {shortDate(now)} <span className="eyebrow__dot" aria-hidden="true" /> Today
          </p>
          <h1 className="display screen-title">{greeting(now)}</h1>
          <p className="screen-sub">
            {longDate(now)} — {greetingLine(view.completed, view.total, view.remaining)}
          </p>
        </div>
        <ProgressRing completed={view.completed} total={view.total} />
      </header>

      {(paused || quiet) && (
        <div className="status-banner" role="status">
          <span className="status-banner__icon" aria-hidden="true">
            <BellOff size={15} strokeWidth={1.8} />
          </span>
          <span className="status-banner__text">
            {paused
              ? 'Reminders are paused. Your rituals are still here.'
              : `Quiet hours — reminders will wait until ${formatTime12(
                  snapshot.settings.quietHours.end
                )}.`}
          </span>
          {paused && (
            <button
              type="button"
              className="status-banner__action"
              onClick={() => void updateSettings({ remindersPaused: false })}
            >
              Resume
            </button>
          )}
        </div>
      )}

      <button type="button" className="quick-add-bar" onClick={() => openQuickAdd(currentSection)}>
        <span className="quick-add-bar__plus" aria-hidden="true">
          <Plus size={16} strokeWidth={2} />
        </span>
        <span className="quick-add-bar__label">Add something small for today…</span>
        <kbd>⌘N</kbd>
      </button>

      {view.total === 0 ? (
        <div className="empty-card empty-card--today">
          <span className="empty-card__mark" aria-hidden="true">
            <Sparkles size={20} strokeWidth={1.6} />
          </span>
          <h2 className="empty-card__title">Today has room.</h2>
          <p className="empty-card__text">
            Begin with one thing you would like to keep — a glass of water, a short walk,
            three lines in a notebook. Small is enough.
          </p>
          <div className="empty-card__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => openQuickAdd(currentSection)}
            >
              <Plus size={15} strokeWidth={1.9} />
              Add a ritual
            </button>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => onNavigate('rituals')}
            >
              Set up rituals
              <ChevronRight size={14} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      ) : (
        <div className="today__sections">
          {sections.map((section) => {
            const Icon = SECTION_ICONS[section.key]
            return (
              <section className="ritual-section" key={section.key} aria-label={section.label}>
                <header className="section-head">
                  <div className="section-head__label">
                    <span className="section-head__icon" aria-hidden="true">
                      <Icon size={14} strokeWidth={1.7} />
                    </span>
                    <h2>{section.label}</h2>
                    <span className="section-head__count tabular">
                      {section.completed}/{section.total}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="section-add"
                    onClick={() => openQuickAdd(section.key)}
                    aria-label={`Add a ${section.label.toLowerCase()} ritual`}
                  >
                    <Plus size={13} strokeWidth={1.9} />
                    Add
                  </button>
                </header>
                <ul className="ritual-list">
                  <AnimatePresence initial={false}>
                    {section.rituals.map((ritual) => (
                      <RitualRow key={ritual.id} view={ritual} dateKey={today} />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            )
          })}
        </div>
      )}

      {allDone && (
        <div className="today__complete">
          <span className="today__complete-icon" aria-hidden="true">
            <CheckCheck size={16} strokeWidth={1.8} />
          </span>
          <div>
            <p className="today__complete-title">Everything is tended.</p>
            <p className="today__complete-text">
              The rest of the day is yours. Nothing more is expected.
            </p>
          </div>
        </div>
      )}

      <p className="today__footnote">
        A checklist, not a judge. Skipped things simply return tomorrow.
      </p>
    </div>
  )
}

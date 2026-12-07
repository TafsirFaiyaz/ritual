import { useCallback, useEffect, useRef, useState } from 'react'
import { addDays, format } from 'date-fns'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CloudRain,
  CloudSun,
  Heart,
  Sun,
  Trash2
} from 'lucide-react'
import type { JournalMood } from '@shared/types'
import { JOURNAL_MOOD_LABELS } from '@shared/types'
import { fromDateKey, toDateKey } from '@shared/date'
import {
  journalExcerpt,
  journalForDate,
  journalWordCount,
  sortJournalEntries
} from '@shared/journal'
import { useApp } from '../state/AppContext'

const MOODS: Array<{ value: JournalMood; icon: typeof Sun }> = [
  { value: 'bright', icon: Sun },
  { value: 'steady', icon: CloudSun },
  { value: 'heavy', icon: CloudRain },
  { value: 'grateful', icon: Heart }
]

export function Journal() {
  const {
    snapshot,
    today,
    saveJournal,
    deleteJournal,
    requestConfirm,
    notify
  } = useApp()
  const [dateKey, setDateKey] = useState(today)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [mood, setMood] = useState<JournalMood | null>(null)
  const [saving, setSaving] = useState(false)
  const loadedKey = useRef('')
  const savingRef = useRef(false)

  const entries = snapshot ? sortJournalEntries(snapshot.journal) : []
  const entry = snapshot ? journalForDate(snapshot.journal, dateKey) : null
  const isToday = dateKey === today
  const selectedDate = fromDateKey(dateKey)
  const hasContent = title.trim().length > 0 || body.trim().length > 0
  const dirty =
    title.trim() !== (entry?.title ?? '') ||
    body.trim() !== (entry?.body ?? '') ||
    mood !== (entry?.mood ?? null)
  const words = journalWordCount(body)

  useEffect(() => {
    if (loadedKey.current === dateKey) return
    loadedKey.current = dateKey
    const next = snapshot ? journalForDate(snapshot.journal, dateKey) : null
    setTitle(next?.title ?? '')
    setBody(next?.body ?? '')
    setMood(next?.mood ?? null)
  }, [dateKey, snapshot])

  const persist = useCallback(async (): Promise<void> => {
    if (savingRef.current || !hasContent) return
    savingRef.current = true
    setSaving(true)
    try {
      await saveJournal({ dateKey, title, body, mood })
    } catch {
      // The context already surfaces the error as a toast.
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }, [body, dateKey, hasContent, mood, saveJournal, title])

  useEffect(() => {
    if (!dirty || !hasContent || saving || loadedKey.current !== dateKey) return
    const timer = window.setTimeout(() => {
      void persist()
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [body, dateKey, dirty, hasContent, mood, persist, saving, title])

  const requestDate = async (nextKey: string): Promise<void> => {
    if (nextKey === dateKey || nextKey > today) return
    if (dirty && hasContent && !saving) {
      const leave = await requestConfirm({
        title: 'Leave this page?',
        body: 'Your latest lines have not been saved yet. Leave them behind or keep writing.',
        confirmLabel: 'Leave without saving',
        cancelLabel: 'Keep writing',
        tone: 'danger'
      })
      if (!leave) return
    }
    setDateKey(nextKey)
  }

  const goDay = (delta: number): void => {
    const next = toDateKey(addDays(selectedDate, delta))
    void requestDate(next)
  }

  const removeEntry = async (): Promise<void> => {
    if (!entry) return
    const confirmed = await requestConfirm({
      title: 'Delete this journal page?',
      body: `The entry for ${format(selectedDate, 'd MMMM yyyy')} will be removed. This cannot be undone.`,
      confirmLabel: 'Delete page',
      tone: 'danger'
    })
    if (!confirmed) return
    await deleteJournal(dateKey)
    setTitle('')
    setBody('')
    setMood(null)
    notify('Journal page deleted.', 'success')
  }

  const status = saving
    ? 'Saving…'
    : dirty
      ? 'Unsaved changes'
      : entry
        ? 'Saved on this device'
        : 'A blank page'

  return (
    <div className="journal-screen">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">A page for the day</p>
          <h1 className="display screen-title">Journal</h1>
          <p className="screen-sub">
            No streaks and no scoring. Just a few honest lines about what happened, kept on this
            device.
          </p>
        </div>
        <div className="journal-head__meta">
          <span className="journal-head__count">
            {entries.length} {entries.length === 1 ? 'page' : 'pages'}
          </span>
          <span className="journal-head__hint">Saved locally</span>
        </div>
      </header>

      <div className="journal-layout">
        <section className="journal-page" aria-label={`Journal for ${format(selectedDate, 'd MMMM yyyy')}`}>
          <div className="journal-daybar">
            <div className="journal-daybar__copy">
              <p className="eyebrow">{isToday ? 'Today' : 'Looking back'}</p>
              <h2 className="journal-day">
                {format(selectedDate, 'EEEE')}
                <span>{format(selectedDate, 'd MMMM yyyy')}</span>
              </h2>
            </div>
            <div className="journal-daybar__controls">
              <button
                type="button"
                className="icon-btn journal-daynav"
                onClick={() => goDay(-1)}
                aria-label="Previous day"
                title="Previous day"
              >
                <ArrowLeft size={15} strokeWidth={1.8} />
              </button>
              <input
                type="date"
                className="journal-date-input"
                value={dateKey}
                max={today}
                onChange={(event) => {
                  if (event.target.value) void requestDate(event.target.value)
                }}
                aria-label="Choose journal date"
              />
              <button
                type="button"
                className="icon-btn journal-daynav"
                onClick={() => goDay(1)}
                disabled={isToday}
                aria-label="Next day"
                title="Next day"
              >
                <ArrowRight size={15} strokeWidth={1.8} />
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm journal-today"
                onClick={() => void requestDate(today)}
                disabled={isToday}
              >
                Today
              </button>
            </div>
          </div>

          <div className="journal-sheet">
            <input
              className="input journal-title-input"
              value={title}
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => {
                if (dirty && hasContent) void persist()
              }}
              placeholder="Give the day a title (optional)"
              aria-label="Journal title"
            />

            <div className="journal-moods" role="group" aria-label="How the day felt">
              {MOODS.map((option) => {
                const Icon = option.icon
                return (
                  <button
                    key={option.value}
                    type="button"
                    className="journal-mood"
                    aria-pressed={mood === option.value}
                    onClick={() => setMood(mood === option.value ? null : option.value)}
                  >
                    <Icon size={13} strokeWidth={1.8} />
                    <span>{JOURNAL_MOOD_LABELS[option.value]}</span>
                  </button>
                )
              })}
            </div>

            <textarea
              className="journal-body"
              value={body}
              maxLength={50_000}
              onChange={(event) => setBody(event.target.value)}
              onBlur={() => {
                if (dirty && hasContent) void persist()
              }}
              placeholder="What happened today? What do you want to remember, or set down?"
              aria-label="Journal entry"
              spellCheck
            />
          </div>

          <footer className="journal-foot">
            <div className="journal-foot__status">
              <span className="journal-status__dot" data-state={saving ? 'saving' : dirty ? 'dirty' : 'saved'} />
              <span>{status}</span>
              <span className="journal-foot__words">
                {words} {words === 1 ? 'word' : 'words'}
              </span>
            </div>
            <div className="journal-foot__actions">
              {entry && (
                <button type="button" className="btn btn--quiet btn--sm" onClick={() => void removeEntry()}>
                  <Trash2 size={13} strokeWidth={1.8} />
                  Delete
                </button>
              )}
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => void persist()}
                disabled={!hasContent || saving || !dirty}
              >
                <Check size={14} strokeWidth={2} />
                {saving ? 'Saving…' : 'Save page'}
              </button>
            </div>
          </footer>
        </section>

        <aside className="panel journal-recent" aria-label="Recent journal pages">
          <header className="panel__head">
            <div>
              <h2 className="panel__title">Recent pages</h2>
              <p className="panel__sub">The last few days, kept close.</p>
            </div>
            <span className="panel__icon" aria-hidden="true">
              <BookOpen size={15} strokeWidth={1.7} />
            </span>
          </header>

          {entries.length === 0 ? (
            <p className="panel__empty">
              Nothing written yet. The page for today is waiting whenever you are.
            </p>
          ) : (
            <div className="journal-recent__list">
              {entries.map((item) => {
                const date = fromDateKey(item.dateKey)
                const MoodIcon = item.mood
                  ? MOODS.find((option) => option.value === item.mood)?.icon
                  : null
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="journal-recent__item"
                    data-active={item.dateKey === dateKey ? 'true' : 'false'}
                    onClick={() => void requestDate(item.dateKey)}
                  >
                    <span className="journal-recent__top">
                      <span className="journal-recent__date">
                        {item.dateKey === today ? 'Today' : format(date, 'EEE d MMM')}
                      </span>
                      {item.mood && (
                        <span className="journal-recent__mood">
                          {MoodIcon && <MoodIcon size={11} strokeWidth={1.9} />}
                          {JOURNAL_MOOD_LABELS[item.mood]}
                        </span>
                      )}
                    </span>
                    <span className="journal-recent__title">{item.title || 'Untitled page'}</span>
                    <span className="journal-recent__excerpt">
                      {journalExcerpt(item.body, 92) || 'A few quiet lines.'}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

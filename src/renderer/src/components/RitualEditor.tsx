import { useEffect, useMemo, useState } from 'react'
import { Bell, BellRing, Clock3, Sparkles, Trash2 } from 'lucide-react'
import { formatMinutes } from '@shared/date'
import { repeatPreset } from '@shared/recurrence'
import {
  ALL_DAYS,
  COLOR_TAGS,
  TIME_OF_DAY_LABELS,
  TIME_OF_DAY_ORDER,
  WEEKDAY_LABELS,
  WEEKDAYS,
  WEEKENDS,
  type ColorTag,
  type Ritual,
  type TimeOfDay
} from '@shared/types'
import { useApp } from '../state/AppContext'
import { Drawer, CloseButton } from '../components/Modal'
import { Segmented, Toggle } from '../components/Controls'
import { RITUAL_ICON_OPTIONS, ritualIcon } from '../lib/icons'

interface FormState {
  title: string
  note: string
  icon: string
  colorTag: ColorTag
  timeOfDay: TimeOfDay
  reminderEnabled: boolean
  reminderTime: string
  repeatDays: number[]
  estimatedMinutes: string
}

const MINUTE_CHOICES = [1, 5, 10, 15, 30, 60]

function blankForm(timeOfDay: TimeOfDay): FormState {
  return {
    title: '',
    note: '',
    icon: 'sparkles',
    colorTag: 'vermilion',
    timeOfDay,
    reminderEnabled: false,
    reminderTime: '09:00',
    repeatDays: [...ALL_DAYS],
    estimatedMinutes: ''
  }
}

function formFromRitual(ritual: Ritual): FormState {
  return {
    title: ritual.title,
    note: ritual.note,
    icon: ritual.icon,
    colorTag: ritual.colorTag,
    timeOfDay: ritual.timeOfDay,
    reminderEnabled: ritual.reminderTime !== null,
    reminderTime: ritual.reminderTime ?? '09:00',
    repeatDays: [...ritual.repeatDays],
    estimatedMinutes: ritual.estimatedMinutes === null ? '' : String(ritual.estimatedMinutes)
  }
}

export function RitualEditor() {
  const {
    editor,
    closeEditor,
    snapshot,
    createRitual,
    updateRitual,
    deleteRitual,
    requestConfirm,
    notify
  } = useApp()
  const [form, setForm] = useState<FormState>(blankForm('morning'))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const editing = useMemo(
    () => (editor?.ritualId ? snapshot?.rituals.find((ritual) => ritual.id === editor.ritualId) ?? null : null),
    [editor?.ritualId, snapshot?.rituals]
  )

  useEffect(() => {
    if (!editor) return
    const existing = editor.ritualId
      ? snapshot?.rituals.find((ritual) => ritual.id === editor.ritualId) ?? null
      : null
    setForm(existing ? formFromRitual(existing) : blankForm(editor.defaultTimeOfDay))
    setError(null)
    setBusy(false)
    // The editor is re-opened with a new object; form state resets per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor])

  if (!editor) return null

  const patch = <K extends keyof FormState>(key: K, value: FormState[K]): void => {
    setForm((current) => ({ ...current, [key]: value }))
    setError(null)
  }

  const preset = repeatPreset(form.repeatDays)

  const applyPreset = (value: 'every' | 'weekdays' | 'weekends' | 'custom'): void => {
    if (value === 'every') patch('repeatDays', [...ALL_DAYS])
    else if (value === 'weekdays') patch('repeatDays', [...WEEKDAYS])
    else if (value === 'weekends') patch('repeatDays', [...WEEKENDS])
    else if (form.repeatDays.length === 0) patch('repeatDays', [...WEEKDAYS])
  }

  const toggleDay = (day: number): void => {
    setForm((current) => {
      const has = current.repeatDays.includes(day)
      const next = has
        ? current.repeatDays.filter((value) => value !== day)
        : [...current.repeatDays, day].sort((a, b) => a - b)
      return { ...current, repeatDays: next }
    })
    setError(null)
  }

  const submit = async (): Promise<void> => {
    const title = form.title.trim()
    if (!title) {
      setError('Give this ritual a name first.')
      return
    }
    if (form.repeatDays.length === 0) {
      setError('Choose at least one repeating day.')
      return
    }
    let minutes: number | null = null
    if (form.estimatedMinutes.trim() !== '') {
      const parsed = Number(form.estimatedMinutes)
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1440) {
        setError('Estimated time should be between 0 and 1440 minutes.')
        return
      }
      minutes = Math.round(parsed)
    }
    const payload = {
      title,
      note: form.note.trim(),
      icon: form.icon,
      colorTag: form.colorTag,
      timeOfDay: form.timeOfDay,
      reminderTime: form.reminderEnabled ? form.reminderTime : null,
      repeatDays: form.repeatDays,
      estimatedMinutes: minutes
    }
    setBusy(true)
    try {
      if (editing) {
        await updateRitual(editing.id, payload)
        notify('Ritual updated.', 'success')
      } else {
        await createRitual(payload)
        notify('Ritual added.', 'success')
      }
      closeEditor()
    } catch {
      setBusy(false)
    }
  }

  const remove = async (): Promise<void> => {
    if (!editing) return
    const confirmed = await requestConfirm({
      title: 'Delete this ritual?',
      body: 'Its past check-ins stay in your history, but the ritual disappears from your lists. Archiving is the gentler option.',
      confirmLabel: 'Delete ritual',
      tone: 'danger'
    })
    if (!confirmed) return
    try {
      await deleteRitual(editing.id)
      closeEditor()
      notify('Ritual deleted. Its history remains.', 'success')
    } catch {
      // The context surfaces the error as a toast.
    }
  }

  return (
    <Drawer open onClose={closeEditor} label={editing ? 'Edit ritual' : 'New ritual'}>
      <form
        className="editor"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <header className="editor__head">
          <div>
            <p className="eyebrow">{editing ? 'Edit ritual' : 'New ritual'}</p>
            <h2 className="editor__title">
              {editing ? 'Shape it gently.' : 'What belongs in your day?'}
            </h2>
          </div>
          <CloseButton onClick={closeEditor} label="Close editor" />
        </header>

        <div className="editor__scroll">
          <div className="field">
            <label className="field__label" htmlFor="ritual-title">
              Name
            </label>
            <input
              id="ritual-title"
              className="input input--title"
              value={form.title}
              onChange={(event) => patch('title', event.target.value)}
              placeholder="A small thing worth keeping"
              maxLength={120}
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="ritual-note">
              Note <span className="field__optional">optional</span>
            </label>
            <textarea
              id="ritual-note"
              className="input textarea"
              value={form.note}
              onChange={(event) => patch('note', event.target.value)}
              placeholder="A line to remind your future self why this matters."
              rows={3}
              maxLength={280}
            />
            <span className="field__hint">{form.note.length}/280</span>
          </div>

          <div className="field">
            <span className="field__label">Symbol</span>
            <div className="icon-grid" role="group" aria-label="Ritual symbol">
              {RITUAL_ICON_OPTIONS.map((name) => {
                const Icon = ritualIcon(name)
                return (
                  <button
                    key={name}
                    type="button"
                    className="icon-choice"
                    aria-pressed={form.icon === name}
                    aria-label={name.replace('-', ' ')}
                    onClick={() => patch('icon', name)}
                  >
                    <Icon size={17} strokeWidth={1.7} />
                  </button>
                )
              })}
            </div>
          </div>

          <div className="field">
            <span className="field__label">Colour</span>
            <div className="color-row" role="group" aria-label="Colour tag">
              {COLOR_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="color-choice"
                  data-color={tag}
                  aria-pressed={form.colorTag === tag}
                  aria-label={tag}
                  title={tag}
                  onClick={() => patch('colorTag', tag)}
                >
                  <span />
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field__label">Part of the day</span>
            <Segmented
              value={form.timeOfDay}
              onChange={(value) => patch('timeOfDay', value)}
              label="Part of the day"
              full
              size="sm"
              options={TIME_OF_DAY_ORDER.map((value) => ({
                value,
                label: TIME_OF_DAY_LABELS[value]
              }))}
            />
          </div>

          <div className="field field--ruled">
            <div className="field__row">
              <div>
                <span className="field__label">Reminder</span>
                <p className="field__hint">
                  A quiet nudge at a set time, skipped during quiet hours.
                </p>
              </div>
              <Toggle
                checked={form.reminderEnabled}
                onChange={(value) => patch('reminderEnabled', value)}
                label="Reminder"
              />
            </div>
            {form.reminderEnabled && (
              <div className="editor__reminder">
                <Clock3 size={15} strokeWidth={1.7} />
                <input
                  type="time"
                  className="input input--time"
                  value={form.reminderTime}
                  onChange={(event) => patch('reminderTime', event.target.value)}
                  aria-label="Reminder time"
                />
                <span className="field__hint">Local time</span>
              </div>
            )}
          </div>

          <div className="field field--ruled">
            <span className="field__label">Repeat</span>
            <div className="preset-row" role="group" aria-label="Repeat pattern">
              {(
                [
                  { value: 'every', label: 'Every day' },
                  { value: 'weekdays', label: 'Weekdays' },
                  { value: 'weekends', label: 'Weekends' },
                  { value: 'custom', label: 'Custom' }
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="chip"
                  aria-pressed={preset === option.value}
                  onClick={() => applyPreset(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="day-row" role="group" aria-label="Days of the week">
              {WEEKDAY_LABELS.map((label, day) => (
                <button
                  key={`${label}-${day}`}
                  type="button"
                  className="day-toggle"
                  aria-pressed={form.repeatDays.includes(day)}
                  aria-label={`Day ${day}`}
                  onClick={() => toggleDay(day)}
                >
                  {label}
                </button>
              ))}
            </div>
            {form.repeatDays.length === 0 && (
              <p className="field-error">Choose at least one day.</p>
            )}
          </div>

          <div className="field field--ruled">
            <div className="field__row">
              <div>
                <label className="field__label" htmlFor="ritual-minutes">
                  Estimated time
                </label>
                <p className="field__hint">
                  Optional. Small estimates make starting easier.
                </p>
              </div>
              <div className="editor__minutes">
                <input
                  id="ritual-minutes"
                  type="number"
                  min={0}
                  max={1440}
                  className="input input--minutes"
                  value={form.estimatedMinutes}
                  onChange={(event) => patch('estimatedMinutes', event.target.value)}
                  placeholder="—"
                />
                <span>min</span>
              </div>
            </div>
            <div className="chip-row">
              {MINUTE_CHOICES.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  className="chip chip--quiet"
                  aria-pressed={form.estimatedMinutes === String(minutes)}
                  onClick={() => patch('estimatedMinutes', String(minutes))}
                >
                  {formatMinutes(minutes)}
                </button>
              ))}
              {form.estimatedMinutes !== '' && (
                <button
                  type="button"
                  className="chip chip--quiet"
                  onClick={() => patch('estimatedMinutes', '')}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {error && <p className="field-error field-error--block">{error}</p>}

          {editing && (
            <button type="button" className="editor__delete" onClick={() => void remove()}>
              <Trash2 size={14} strokeWidth={1.7} />
              Delete this ritual…
            </button>
          )}
        </div>

        <footer className="editor__foot">
          <span className="editor__foot-hint">
            {form.reminderEnabled ? (
              <>
                <BellRing size={13} strokeWidth={1.7} />
                Reminder at {form.reminderTime}
              </>
            ) : (
              <>
                <Bell size={13} strokeWidth={1.7} />
                No reminder
              </>
            )}
          </span>
          <div className="editor__foot-actions">
            <button type="button" className="btn btn--ghost" onClick={closeEditor}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              <Sparkles size={14} strokeWidth={1.8} />
              {editing ? 'Save changes' : 'Create ritual'}
            </button>
          </div>
        </footer>
      </form>
    </Drawer>
  )
}

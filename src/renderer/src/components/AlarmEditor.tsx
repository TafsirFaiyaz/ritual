import { useEffect, useState, type FormEvent } from 'react'
import { AlarmClock, BellRing, Trash2 } from 'lucide-react'
import type { Alarm } from '@shared/types'
import { ALL_DAYS, WEEKDAY_LABELS, WEEKDAYS, WEEKENDS } from '@shared/types'
import { toDateKey } from '@shared/date'
import { useApp } from '../state/AppContext'
import { Drawer, CloseButton } from './Modal'

type RepeatPreset = 'once' | 'every' | 'weekdays' | 'weekends' | 'custom'

const PRESETS: Array<{ value: RepeatPreset; label: string }> = [
  { value: 'once', label: 'Once' },
  { value: 'every', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekends', label: 'Weekends' },
  { value: 'custom', label: 'Custom' }
]

function sameDays(days: number[], expected: number[]): boolean {
  return days.length === expected.length && expected.every((day) => days.includes(day))
}

function presetFor(days: number[]): RepeatPreset {
  if (days.length === 0) return 'once'
  if (sameDays(days, ALL_DAYS)) return 'every'
  if (sameDays(days, WEEKDAYS)) return 'weekdays'
  if (sameDays(days, WEEKENDS)) return 'weekends'
  return 'custom'
}

function defaultStart(now: Date): { time: string; dateKey: string } {
  const at = new Date(now.getTime() + 60 * 60 * 1000)
  at.setSeconds(0, 0)
  return {
    time: `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`,
    dateKey: toDateKey(at)
  }
}

interface AlarmEditorProps {
  open: boolean
  alarm: Alarm | null
  onClose: () => void
}

export function AlarmEditor({ open, alarm, onClose }: AlarmEditorProps) {
  const { now, createAlarm, updateAlarm, deleteAlarm, requestConfirm, notify } = useApp()
  const [label, setLabel] = useState('')
  const [time, setTime] = useState('07:00')
  const [dateKey, setDateKey] = useState(toDateKey(now))
  const [preset, setPreset] = useState<RepeatPreset>('once')
  const [days, setDays] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    const fallback = defaultStart(now)
    setLabel(alarm?.label ?? '')
    setTime(alarm?.time ?? fallback.time)
    setDateKey(alarm?.dateKey ?? fallback.dateKey)
    setPreset(alarm ? presetFor(alarm.repeatDays) : 'once')
    setDays(alarm ? [...alarm.repeatDays] : [])
    setError(null)
    setSaving(false)
    // `now` is only a starting point; the form must not reset while the clock ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, alarm?.id])

  const choosePreset = (value: RepeatPreset): void => {
    setPreset(value)
    if (value === 'once') {
      setDays([])
      return
    }
    if (value === 'every') setDays([...ALL_DAYS])
    else if (value === 'weekdays') setDays([...WEEKDAYS])
    else if (value === 'weekends') setDays([...WEEKENDS])
    else if (days.length === 0) setDays([...WEEKDAYS])
  }

  const toggleDay = (day: number): void => {
    setDays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day].sort((a, b) => a - b)
    )
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (saving) return
    if (!time) {
      setError('Choose a time for the alarm.')
      return
    }
    if (preset === 'custom' && days.length === 0) {
      setError('Choose at least one day to repeat on.')
      return
    }
    if (preset === 'once' && !dateKey) {
      setError('Choose a date for this one-time alarm.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      const payload = {
        label,
        time,
        repeatDays: preset === 'once' ? [] : days,
        dateKey: preset === 'once' ? dateKey : null
      }
      if (alarm) {
        await updateAlarm(alarm.id, payload)
        notify('Alarm updated.', 'success')
      } else {
        await createAlarm(payload)
        notify('Alarm set.', 'success')
      }
      onClose()
    } catch {
      // The context already surfaces the error.
    } finally {
      setSaving(false)
    }
  }

  const remove = async (): Promise<void> => {
    if (!alarm) return
    const confirmed = await requestConfirm({
      title: 'Delete this alarm?',
      body: `“${alarm.label.trim() || 'Alarm'}” will be removed. This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger'
    })
    if (!confirmed) return
    await deleteAlarm(alarm.id)
    notify('Alarm deleted.', 'success')
    onClose()
  }

  return (
    <Drawer open={open} onClose={onClose} label={alarm ? 'Edit alarm' : 'New alarm'}>
      <form className="editor alarm-editor" onSubmit={(event) => void submit(event)}>
        <header className="editor__head">
          <div>
            <p className="eyebrow">{alarm ? 'Edit alarm' : 'Set an alarm'}</p>
            <h2 className="editor__title">{alarm ? alarm.label.trim() || 'Alarm' : 'A time to be interrupted'}</h2>
          </div>
          <CloseButton onClick={onClose} />
        </header>

        <div className="editor__scroll">
          <div className="alarm-editor__clock" aria-hidden="true">
            <span className="alarm-editor__mark">
              <AlarmClock size={22} strokeWidth={1.6} />
            </span>
            <div>
              <strong>{time || '—'}</strong>
              <span>Local time</span>
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="alarm-label">
              What is it for? <span className="field__optional">optional</span>
            </label>
            <input
              id="alarm-label"
              className="input input--title"
              value={label}
              maxLength={120}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Train, call, evening pages…"
              autoFocus
            />
          </div>

          <div className="alarm-editor__time-row">
            <div className="field">
              <label className="field__label" htmlFor="alarm-time">
                Time
              </label>
              <input
                id="alarm-time"
                type="time"
                className="input input--time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            </div>
            {preset === 'once' && (
              <div className="field">
                <label className="field__label" htmlFor="alarm-date">
                  Date
                </label>
                <input
                  id="alarm-date"
                  type="date"
                  className="input input--time"
                  value={dateKey}
                  onChange={(event) => setDateKey(event.target.value)}
                />
              </div>
            )}
          </div>

          <div className="field field--ruled">
            <span className="field__label">Repeat</span>
            <div className="preset-row" role="group" aria-label="Repeat pattern">
              {PRESETS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className="preset"
                  aria-pressed={preset === item.value}
                  onClick={() => choosePreset(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {preset !== 'once' && (
              <div className="day-row" role="group" aria-label="Days of the week">
                {WEEKDAY_LABELS.map((dayLabel, day) => (
                  <button
                    key={day}
                    type="button"
                    className="day-toggle"
                    aria-pressed={days.includes(day)}
                    aria-label={`Repeat on day ${day + 1}`}
                    onClick={() => toggleDay(day)}
                  >
                    {dayLabel}
                  </button>
                ))}
              </div>
            )}

            {preset === 'custom' && days.length === 0 && (
              <p className="field__hint">Choose at least one day.</p>
            )}
          </div>

          <div className="alarm-editor__note">
            <BellRing size={14} strokeWidth={1.8} aria-hidden="true" />
            <p>
              Alarms are deliberate. They ring even during quiet hours and while gentle reminders
              are paused, then wait for you to snooze or stop them.
            </p>
          </div>

          {alarm?.lastFiredAt && (
            <p className="alarm-editor__last">
              Last rang {new Date(alarm.lastFiredAt).toLocaleString()}.
            </p>
          )}

          {error && <p className="field-error field-error--block">{error}</p>}
        </div>

        <footer className="editor__foot">
          <div>
            {alarm && (
              <button type="button" className="editor__delete" onClick={() => void remove()}>
                <Trash2 size={13} strokeWidth={1.8} />
                Delete alarm
              </button>
            )}
          </div>
          <div className="editor__foot-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : alarm ? 'Save changes' : 'Set alarm'}
            </button>
          </div>
        </footer>
      </form>
    </Drawer>
  )
}

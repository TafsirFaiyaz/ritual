import { useMemo, useState } from 'react'
import { AlarmClock, Check, Pencil, Plus, RotateCcw, Timer, Trash2 } from 'lucide-react'
import type { Alarm } from '@shared/types'
import { formatTime12 } from '@shared/date'
import {
  ALARM_GRACE_MS,
  alarmCountdownLabel,
  alarmDayLabel,
  alarmRepeatLabel,
  nextAlarmOccurrence,
  quickTimerAt
} from '@shared/alarms'
import { format } from 'date-fns'
import { useApp } from '../state/AppContext'
import { AlarmEditor } from '../components/AlarmEditor'
import { Toggle } from '../components/Controls'

const QUICK_MINUTES = [10, 20, 30, 60]

function nextLabel(alarm: Alarm, at: Date | null, now: Date): string {
  if (!alarm.enabled) {
    return alarm.repeatDays.length === 0 && alarm.lastFiredAt ? 'Finished' : 'Silenced'
  }
  if (!at) return alarm.repeatDays.length === 0 ? 'Missed — re-arm to use again' : 'No next ring'
  const schedule =
    alarm.repeatDays.length === 0 ? alarmDayLabel(alarm, now) || 'Once' : alarmRepeatLabel(alarm)
  return `${schedule} · ${alarmCountdownLabel(at, now)}`
}

function AlarmRow({
  alarm,
  at,
  now,
  next,
  onEdit,
  onToggle,
  onRearm,
  onDelete
}: {
  alarm: Alarm
  at: Date | null
  now: Date
  next: boolean
  onEdit: () => void
  onToggle: (enabled: boolean) => void
  onRearm: () => void
  onDelete: () => void
}) {
  const expired = alarm.enabled && !at && alarm.repeatDays.length === 0
  return (
    <article
      className="alarm-row"
      data-enabled={alarm.enabled ? 'true' : 'false'}
      data-next={next ? 'true' : 'false'}
    >
      <div className="alarm-row__clock">
        <span className="alarm-row__time">{formatTime12(alarm.time)}</span>
        <span className="alarm-row__state">{nextLabel(alarm, at, now)}</span>
      </div>

      <div className="alarm-row__main">
        <div className="alarm-row__head">
          <h3 className="alarm-row__label">{alarm.label.trim() || 'Alarm'}</h3>
          {next && (
            <span className="alarm-row__badge">
              <AlarmClock size={10} strokeWidth={2.1} />
              Next
            </span>
          )}
          {expired && <span className="alarm-row__badge alarm-row__badge--quiet">Missed</span>}
        </div>
        <p className="alarm-row__meta">
          {alarm.repeatDays.length === 0
            ? 'One time only'
            : `${alarmRepeatLabel(alarm)} · rings even in quiet hours`}
        </p>
      </div>

      <div className="alarm-row__actions">
        {expired && (
          <button
            type="button"
            className="alarm-row__rearm"
            onClick={onRearm}
            title="Set this one-off alarm for its next time"
          >
            <RotateCcw size={12} strokeWidth={1.9} />
            Re-arm
          </button>
        )}
        <button
          type="button"
          className="icon-btn icon-btn--sm"
          onClick={onEdit}
          aria-label={`Edit ${alarm.label || 'alarm'}`}
          title="Edit"
        >
          <Pencil size={14} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--sm alarm-row__delete"
          onClick={onDelete}
          aria-label={`Delete ${alarm.label || 'alarm'}`}
          title="Delete"
        >
          <Trash2 size={14} strokeWidth={1.8} />
        </button>
        <Toggle
          checked={alarm.enabled}
          onChange={onToggle}
          label={`${alarm.enabled ? 'Silence' : 'Enable'} ${alarm.label || 'alarm'}`}
        />
      </div>
    </article>
  )
}

export function Alarms() {
  const { snapshot, now, createAlarm, toggleAlarm, deleteAlarm, requestConfirm, notify } = useApp()
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [quickBusy, setQuickBusy] = useState<number | null>(null)

  const alarms = snapshot?.alarms ?? []
  const editing = editingId ? alarms.find((alarm) => alarm.id === editingId) ?? null : null

  const rows = useMemo(() => {
    return alarms
      .map((alarm) => ({ alarm, at: nextAlarmOccurrence(alarm, now, ALARM_GRACE_MS) }))
      .sort((a, b) => {
        if (a.at && b.at) return a.at.getTime() - b.at.getTime()
        if (a.at) return -1
        if (b.at) return 1
        return a.alarm.time.localeCompare(b.alarm.time)
      })
  }, [alarms, now])

  const nextId = rows.find((row) => row.at)?.alarm.id ?? null

  const openNew = (): void => {
    setEditingId(null)
    setEditorOpen(true)
  }

  const openEdit = (id: string): void => {
    setEditingId(id)
    setEditorOpen(true)
  }

  const closeEditor = (): void => {
    setEditorOpen(false)
    setEditingId(null)
  }

  const addQuick = async (minutes: number): Promise<void> => {
    if (quickBusy !== null) return
    setQuickBusy(minutes)
    const at = quickTimerAt(now, minutes)
    try {
      await createAlarm({
        label: `${minutes}-minute reminder`,
        time: format(at, 'HH:mm'),
        dateKey: format(at, 'yyyy-MM-dd'),
        repeatDays: []
      })
      notify(`Set for ${formatTime12(format(at, 'HH:mm'))}.`, 'success')
    } catch {
      // The context already surfaces the error.
    } finally {
      setQuickBusy(null)
    }
  }

  const rearm = async (alarm: Alarm): Promise<void> => {
    try {
      await toggleAlarm(alarm.id, true)
      notify('Re-armed for its next time.', 'success')
    } catch {
      // The context already surfaces the error.
    }
  }

  const remove = async (alarm: Alarm): Promise<void> => {
    const confirmed = await requestConfirm({
      title: 'Delete this alarm?',
      body: `“${alarm.label.trim() || 'Alarm'}” will be removed. This cannot be undone.`,
      confirmLabel: 'Delete',
      tone: 'danger'
    })
    if (!confirmed) return
    await deleteAlarm(alarm.id)
    notify('Alarm deleted.', 'success')
  }

  return (
    <div className="alarms-screen">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">Be interrupted, on purpose</p>
          <h1 className="display screen-title">Alarms</h1>
          <p className="screen-sub">
            A clock for the moments that cannot slip. Set a time, choose the days, and let it ring —
            even during quiet hours, and even while gentle reminders are paused.
          </p>
        </div>
        <button type="button" className="btn btn--primary screen-action" onClick={openNew}>
          <Plus size={15} strokeWidth={2} />
          New alarm
        </button>
      </header>

      <section className="quick-timers" aria-label="Quick reminders">
        <div className="quick-timers__copy">
          <span className="quick-timers__icon" aria-hidden="true">
            <Timer size={16} strokeWidth={1.8} />
          </span>
          <div>
            <p className="quick-timers__title">A quick reminder</p>
            <p className="quick-timers__sub">Set an alarm a few minutes from now, then carry on.</p>
          </div>
        </div>
        <div className="quick-timers__actions">
          {QUICK_MINUTES.map((minutes) => (
            <button
              key={minutes}
              type="button"
              className="quick-timer"
              onClick={() => void addQuick(minutes)}
              disabled={quickBusy !== null}
            >
              <span>+{minutes}</span>
              min
            </button>
          ))}
        </div>
      </section>

      {alarms.length === 0 ? (
        <div className="empty-card">
          <span className="empty-card__mark">
            <AlarmClock size={21} strokeWidth={1.7} />
          </span>
          <h2 className="empty-card__title">Nothing to be woken by yet.</h2>
          <p className="empty-card__text">
            Add an alarm for a train, a call, a page you promised to write. Quick reminders above are
            the fastest way to start.
          </p>
          <div className="empty-card__actions">
            <button type="button" className="btn btn--primary" onClick={openNew}>
              <Plus size={15} strokeWidth={2} />
              Set the first alarm
            </button>
          </div>
        </div>
      ) : (
        <section className="alarm-list" aria-label="Your alarms">
          <header className="alarm-list__head">
            <h2>Set alarms</h2>
            <span>
              {alarms.length} {alarms.length === 1 ? 'alarm' : 'alarms'}
            </span>
          </header>
          {rows.map(({ alarm, at }) => (
            <AlarmRow
              key={alarm.id}
              alarm={alarm}
              at={at}
              now={now}
              next={alarm.id === nextId}
              onEdit={() => openEdit(alarm.id)}
              onToggle={(enabled) => void toggleAlarm(alarm.id, enabled).catch(() => undefined)}
              onRearm={() => void rearm(alarm)}
              onDelete={() => void remove(alarm)}
            />
          ))}
          <p className="alarm-list__foot">
            <Check size={12} strokeWidth={2} aria-hidden="true" />
            Alarms ring once, then snooze or stop. Repeating alarms come back on their next day.
          </p>
        </section>
      )}

      <AlarmEditor open={editorOpen} alarm={editing} onClose={closeEditor} />
    </div>
  )
}

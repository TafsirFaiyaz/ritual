import { addDays, differenceInCalendarDays, format, startOfDay } from 'date-fns'
import type { Alarm, AlarmSnoozeOption, AppData, ReminderCandidate } from './types'
import { ALL_DAYS, WEEKDAYS, WEEKENDS } from './types'
import { formatTime12, fromDateKey, timeOnDate, toDateKey } from './date'

export const ALARM_GRACE_MS = 90_000

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const SNOOZE_MINUTES: Record<AlarmSnoozeOption, number> = {
  '5m': 5,
  '10m': 10,
  '20m': 20
}

export function alarmSnoozeMinutes(option: AlarmSnoozeOption): number {
  return SNOOZE_MINUTES[option]
}

function isSameDaySet(days: number[], expected: number[]): boolean {
  if (days.length !== expected.length) return false
  return expected.every((day) => days.includes(day))
}

/** The next time this alarm should ring, including any snooze. */
export function nextAlarmOccurrence(
  alarm: Alarm,
  now: Date,
  graceMs = 0
): Date | null {
  if (!alarm.enabled) return null

  if (alarm.snoozedUntil) {
    const snoozed = new Date(alarm.snoozedUntil)
    if (!Number.isNaN(snoozed.getTime()) && snoozed.getTime() >= now.getTime() - graceMs) {
      return snoozed
    }
  }

  return nextScheduledOccurrence(alarm, now, graceMs)
}

function nextScheduledOccurrence(alarm: Alarm, now: Date, graceMs: number): Date | null {
  if (alarm.repeatDays.length === 0) {
    if (!alarm.dateKey) return null
    const at = timeOnDate(fromDateKey(alarm.dateKey), alarm.time)
    if (at.getTime() < now.getTime() - graceMs) return null
    if (alarm.lastFiredAt && new Date(alarm.lastFiredAt).getTime() >= at.getTime()) return null
    return at
  }

  const start = startOfDay(now)
  for (let offset = 0; offset < 8; offset += 1) {
    const day = addDays(start, offset)
    if (!alarm.repeatDays.includes(day.getDay())) continue
    const at = timeOnDate(day, alarm.time)
    if (at.getTime() < now.getTime() - graceMs) continue
    if (alarm.lastFiredAt && new Date(alarm.lastFiredAt).getTime() >= at.getTime()) continue
    return at
  }
  return null
}

/**
 * Alarms are intentionally independent of quiet hours and the reminder pause
 * switch: an alarm is a promise to be interrupted.
 */
export function collectAlarmCandidates(
  data: Pick<AppData, 'alarms'>,
  now: Date
): ReminderCandidate[] {
  const candidates: ReminderCandidate[] = []

  for (const alarm of data.alarms) {
    if (!alarm.enabled) continue
    const label = alarm.label.trim() || 'Alarm'
    const body = `Alarm for ${formatTime12(alarm.time)}`

    if (alarm.snoozedUntil) {
      const snoozed = new Date(alarm.snoozedUntil)
      if (
        !Number.isNaN(snoozed.getTime()) &&
        snoozed.getTime() >= now.getTime() - ALARM_GRACE_MS
      ) {
        candidates.push({
          key: `alarm-snooze:${alarm.id}:${snoozed.toISOString()}`,
          kind: 'alarm',
          at: snoozed,
          ritualId: null,
          alarmId: alarm.id,
          dateKey: toDateKey(snoozed),
          title: label,
          body: `Snoozed · ${body.toLowerCase()}`
        })
      }
    }

    const regular = nextScheduledOccurrence(
      { ...alarm, snoozedUntil: null },
      now,
      ALARM_GRACE_MS
    )
    if (regular) {
      candidates.push({
        key: `alarm:${alarm.id}:${toDateKey(regular)}:${alarm.time}`,
        kind: 'alarm',
        at: regular,
        ritualId: null,
        alarmId: alarm.id,
        dateKey: toDateKey(regular),
        title: label,
        body
      })
    }
  }

  return candidates.sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** The alarm that will ring soonest, for the screen and tray. */
export function nextAlarm(
  alarms: Alarm[],
  now: Date
): { alarm: Alarm; at: Date } | null {
  let best: { alarm: Alarm; at: Date } | null = null
  for (const alarm of alarms) {
    const at = nextAlarmOccurrence(alarm, now, ALARM_GRACE_MS)
    if (!at) continue
    if (!best || at.getTime() < best.at.getTime()) best = { alarm, at }
  }
  return best
}

/** Round a quick timer up to the next whole minute, so it never rings early. */
export function quickTimerAt(now: Date, minutes: number): Date {
  const target = new Date(now.getTime() + minutes * 60_000)
  if (target.getSeconds() !== 0 || target.getMilliseconds() !== 0) {
    target.setMinutes(target.getMinutes() + 1)
  }
  target.setSeconds(0, 0)
  return target
}

export function alarmRepeatLabel(alarm: Pick<Alarm, 'repeatDays'>): string {
  if (alarm.repeatDays.length === 0) return 'Once'
  if (isSameDaySet(alarm.repeatDays, ALL_DAYS)) return 'Every day'
  if (isSameDaySet(alarm.repeatDays, WEEKDAYS)) return 'Weekdays'
  if (isSameDaySet(alarm.repeatDays, WEEKENDS)) return 'Weekends'
  return [...alarm.repeatDays]
    .sort((a, b) => a - b)
    .map((day) => SHORT_DAYS[day])
    .join(', ')
}

export function alarmDayLabel(
  alarm: Pick<Alarm, 'dateKey'>,
  now: Date = new Date()
): string {
  if (!alarm.dateKey) return ''
  const date = fromDateKey(alarm.dateKey)
  const diff = differenceInCalendarDays(date, now)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return format(date, 'EEE, MMM d')
}

export function alarmCountdownLabel(at: Date, now: Date = new Date()): string {
  const diff = at.getTime() - now.getTime()
  if (diff <= 0) return 'Any moment'
  const minutes = Math.ceil(diff / 60_000)
  if (minutes < 60) return `In ${minutes} min`
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    return rest === 0 ? `In ${hours} hr` : `In ${hours} hr ${rest} min`
  }
  const days = differenceInCalendarDays(at, now)
  if (days === 1) return 'Tomorrow'
  if (days < 7) return `In ${days} days`
  return format(at, 'MMM d')
}

/** A quiet description for the alarm row, e.g. “Weekdays · 5:30 PM”. */
export function alarmScheduleLabel(alarm: Alarm, now: Date = new Date()): string {
  if (alarm.repeatDays.length > 0) return alarmRepeatLabel(alarm)
  return alarmDayLabel(alarm, now) || 'Once'
}

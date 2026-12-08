import { describe, expect, it } from 'vitest'
import type { Alarm } from '../src/shared/types'
import { ALL_DAYS, WEEKDAYS } from '../src/shared/types'
import { toDateKey } from '../src/shared/date'
import {
  ALARM_GRACE_MS,
  alarmCountdownLabel,
  alarmDayLabel,
  alarmRepeatLabel,
  collectAlarmCandidates,
  nextAlarm,
  nextAlarmOccurrence,
  quickTimerAt
} from '../src/shared/alarms'

const NOW = new Date(2026, 4, 18, 9, 0) // Monday, local
const TODAY = toDateKey(NOW)

function makeAlarm(overrides: Partial<Alarm> = {}): Alarm {
  return {
    id: overrides.id ?? 'a1',
    label: overrides.label ?? 'Morning pages',
    time: overrides.time ?? '07:00',
    dateKey: overrides.dateKey !== undefined ? overrides.dateKey : null,
    repeatDays: overrides.repeatDays ?? [...ALL_DAYS],
    enabled: overrides.enabled ?? true,
    snoozedUntil: overrides.snoozedUntil ?? null,
    lastFiredAt: overrides.lastFiredAt ?? null,
    createdAt: overrides.createdAt ?? NOW.toISOString(),
    updatedAt: overrides.updatedAt ?? NOW.toISOString()
  }
}

describe('alarm scheduling', () => {
  it('rings a one-off alarm at its time and never after its day', () => {
    const tomorrow = new Date(2026, 4, 19, 7, 30)
    const alarm = makeAlarm({ repeatDays: [], dateKey: toDateKey(tomorrow), time: '07:30' })
    expect(nextAlarmOccurrence(alarm, NOW)?.getTime()).toBe(tomorrow.getTime())

    const after = new Date(2026, 4, 20, 8, 0)
    expect(nextAlarmOccurrence(alarm, after, ALARM_GRACE_MS)).toBeNull()
  })

  it('does not ring a one-off alarm twice', () => {
    const at = new Date(2026, 4, 18, 7, 30)
    const alarm = makeAlarm({
      repeatDays: [],
      dateKey: TODAY,
      time: '07:30',
      lastFiredAt: at.toISOString()
    })
    expect(nextAlarmOccurrence(alarm, new Date(2026, 4, 18, 7, 31))).toBeNull()
  })

  it('finds the next matching day for a repeating alarm', () => {
    const alarm = makeAlarm({ repeatDays: [...WEEKDAYS], time: '07:00' })
    const next = nextAlarmOccurrence(alarm, NOW)
    expect(next).not.toBeNull()
    expect(next?.getDay()).toBe(2) // Tuesday, because Monday 07:00 has passed
    expect(next?.getHours()).toBe(7)
  })

  it('honours quiet hours and pause only for rituals, not alarms', () => {
    const alarm = makeAlarm({ repeatDays: [...ALL_DAYS], time: '22:30' })
    const candidates = collectAlarmCandidates({ alarms: [alarm] }, new Date(2026, 4, 18, 21, 0))
    expect(candidates).toHaveLength(1)
    expect(candidates[0]?.kind).toBe('alarm')
    expect(candidates[0]?.at.getHours()).toBe(22)
  })

  it('prefers a snoozed time over the regular occurrence', () => {
    const snoozed = new Date(NOW.getTime() + 10 * 60_000)
    const alarm = makeAlarm({
      repeatDays: [...ALL_DAYS],
      time: '09:00',
      snoozedUntil: snoozed.toISOString()
    })
    expect(nextAlarmOccurrence(alarm, NOW)?.getTime()).toBe(snoozed.getTime())

    const candidates = collectAlarmCandidates({ alarms: [alarm] }, NOW)
    expect(candidates.some((candidate) => candidate.key.startsWith('alarm-snooze:'))).toBe(true)
  })

  it('rounds a quick timer up to the next whole minute', () => {
    const at = new Date(2026, 4, 18, 9, 0, 30)
    const target = quickTimerAt(at, 10)
    expect(target.getSeconds()).toBe(0)
    expect(target.getMilliseconds()).toBe(0)
    expect(target.getTime()).toBe(new Date(2026, 4, 18, 9, 11).getTime())
  })

  it('picks the soonest enabled alarm for the tray and sidebar', () => {
    const soon = makeAlarm({
      id: 'soon',
      repeatDays: [],
      dateKey: TODAY,
      time: '10:00'
    })
    const later = makeAlarm({ id: 'later', repeatDays: [...ALL_DAYS], time: '18:00' })
    const off = makeAlarm({ id: 'off', repeatDays: [...ALL_DAYS], time: '09:15', enabled: false })
    const result = nextAlarm([later, off, soon], NOW)
    expect(result?.alarm.id).toBe('soon')
  })

  it('describes repeat patterns and countdowns', () => {
    expect(alarmRepeatLabel(makeAlarm({ repeatDays: [...ALL_DAYS] }))).toBe('Every day')
    expect(alarmRepeatLabel(makeAlarm({ repeatDays: [...WEEKDAYS] }))).toBe('Weekdays')
    expect(alarmRepeatLabel(makeAlarm({ repeatDays: [1, 3, 5] }))).toBe('Mon, Wed, Fri')
    expect(alarmRepeatLabel(makeAlarm({ repeatDays: [] }))).toBe('Once')
    expect(alarmDayLabel({ dateKey: TODAY }, NOW)).toBe('Today')
    expect(alarmCountdownLabel(new Date(2026, 4, 18, 9, 10), NOW)).toBe('In 10 min')
  })
})

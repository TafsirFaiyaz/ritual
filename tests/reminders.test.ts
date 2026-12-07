import { describe, expect, it } from 'vitest'
import type { AppData, CompletionRecord, Ritual, Settings } from '../src/shared/types'
import { ALL_DAYS } from '../src/shared/types'
import { createDefaultData } from '../src/shared/defaults'
import { toDateKey } from '../src/shared/date'
import {
  collectReminderCandidates,
  dueReminders,
  isWithinQuietHours,
  moveOutOfQuietHours,
  nextReminder,
  snoozeUntil
} from '../src/shared/reminders'

const NOW = new Date(2026, 4, 18, 7, 0) // Monday, local
const TODAY = toDateKey(NOW)

function makeRitual(overrides: Partial<Ritual> = {}): Ritual {
  return {
    id: overrides.id ?? 'r1',
    title: overrides.title ?? 'Drink water',
    note: overrides.note ?? '',
    icon: 'droplets',
    colorTag: 'forest',
    timeOfDay: overrides.timeOfDay ?? 'morning',
    reminderTime: overrides.reminderTime !== undefined ? overrides.reminderTime : '07:30',
    repeatDays: overrides.repeatDays ?? [...ALL_DAYS],
    estimatedMinutes: null,
    order: overrides.order ?? 0,
    createdAt: overrides.createdAt ?? new Date(2026, 3, 1, 8).toISOString(),
    archivedAt: overrides.archivedAt ?? null,
    deletedAt: null
  }
}

function makeData(
  rituals: Ritual[],
  overrides: Partial<Settings> = {},
  completions: CompletionRecord[] = []
): AppData {
  const base = createDefaultData(NOW)
  return {
    ...base,
    rituals,
    completions,
    settings: {
      ...base.settings,
      onboardingComplete: true,
      dailyDigestTime: '08:00',
      ...overrides
    }
  }
}

describe('reminder scheduling', () => {
  it('finds the next per-ritual reminder at local time', () => {
    const data = makeData([makeRitual()])
    const candidates = collectReminderCandidates(data, NOW)
    const candidate = nextReminder(candidates, NOW)
    expect(candidate?.kind).toBe('ritual')
    expect(candidate?.ritualId).toBe('r1')
    expect(candidate?.at.getHours()).toBe(7)
    expect(candidate?.at.getMinutes()).toBe(30)
    expect(candidate?.at.toDateString()).toBe(NOW.toDateString())
  })

  it('fires a reminder that just became due but not a stale one', () => {
    const data = makeData([makeRitual()])
    const dueNow = new Date(2026, 4, 18, 7, 30, 10)
    const due = dueReminders(collectReminderCandidates(data, NOW), dueNow)
    expect(due).toHaveLength(1)
    expect(due[0]?.ritualId).toBe('r1')

    const stale = new Date(2026, 4, 18, 7, 32)
    expect(dueReminders(collectReminderCandidates(data, NOW), stale)).toHaveLength(0)
  })

  it('never notifies during quiet hours, including overnight windows', () => {
    const quiet = { enabled: true, start: '22:00', end: '07:00' }
    expect(isWithinQuietHours(new Date(2026, 4, 18, 23, 0), quiet)).toBe(true)
    expect(isWithinQuietHours(new Date(2026, 4, 18, 6, 59), quiet)).toBe(true)
    expect(isWithinQuietHours(new Date(2026, 4, 18, 7, 0), quiet)).toBe(false)
    expect(isWithinQuietHours(new Date(2026, 4, 18, 21, 59), quiet)).toBe(false)

    const early = makeData([makeRitual({ reminderTime: '06:30' })], {
      quietHours: quiet,
      dailyDigestTime: '06:00'
    })
    expect(collectReminderCandidates(early, NOW)).toHaveLength(0)

    const atEnd = makeData([makeRitual({ reminderTime: '07:00' })], {
      quietHours: quiet,
      dailyDigestTime: '06:00'
    })
    expect(collectReminderCandidates(atEnd, NOW)).toHaveLength(1)
  })

  it('moves snoozes out of quiet hours', () => {
    const quiet = { enabled: true, start: '22:00', end: '07:00' }
    const late = new Date(2026, 4, 18, 21, 55)
    const at = snoozeUntil('10m', { reminderTime: '21:55' }, late, quiet)
    expect(at.getHours()).toBe(7)
    expect(at.getMinutes()).toBe(0)
    expect(at.getDate()).toBe(late.getDate() + 1)

    const moved = moveOutOfQuietHours(new Date(2026, 4, 18, 23, 0), quiet)
    expect(moved.getHours()).toBe(7)
    expect(moved.getDate()).toBe(19)
  })

  it('supports 10 minute, 1 hour and tomorrow snoozes', () => {
    const quiet = { enabled: false, start: '22:00', end: '07:00' }
    expect(snoozeUntil('10m', { reminderTime: '07:30' }, NOW, quiet).getTime()).toBe(
      NOW.getTime() + 10 * 60 * 1000
    )
    expect(snoozeUntil('1h', { reminderTime: '07:30' }, NOW, quiet).getTime()).toBe(
      NOW.getTime() + 60 * 60 * 1000
    )
    const tomorrow = snoozeUntil('tomorrow', { reminderTime: '07:30' }, NOW, quiet)
    expect(tomorrow.getDate()).toBe(19)
    expect(tomorrow.getHours()).toBe(7)
    expect(tomorrow.getMinutes()).toBe(30)
    const fallback = snoozeUntil('tomorrow', { reminderTime: null }, NOW, quiet)
    expect(fallback.getHours()).toBe(9)
  })

  it('honours persisted snoozes across candidate collection', () => {
    const ritual = makeRitual()
    const snoozedUntil = new Date(2026, 4, 18, 7, 45).toISOString()
    const data = makeData([ritual], {}, [
      {
        dateKey: TODAY,
        ritualId: 'r1',
        completedAt: null,
        skipped: false,
        snoozedUntil
      }
    ])
    const candidate = collectReminderCandidates(data, NOW).find((item) => item.kind === 'snooze')
    expect(candidate).toBeDefined()
    expect(candidate?.at.getHours()).toBe(7)
    expect(candidate?.at.getMinutes()).toBe(45)
  })

  it('skips completed, skipped, archived, paused and unscheduled rituals', () => {
    const data = makeData([makeRitual()], {}, [
      {
        dateKey: TODAY,
        ritualId: 'r1',
        completedAt: NOW.toISOString(),
        skipped: false,
        snoozedUntil: null
      }
    ])
    expect(collectReminderCandidates(data, NOW)).toHaveLength(0)

    const paused = makeData([makeRitual()], { remindersPaused: true })
    expect(collectReminderCandidates(paused, NOW)).toHaveLength(0)

    const archived = makeData([makeRitual({ archivedAt: NOW.toISOString() })])
    expect(collectReminderCandidates(archived, NOW)).toHaveLength(0)

    const notToday = makeData([makeRitual({ repeatDays: [2] })])
    expect(collectReminderCandidates(notToday, NOW)).toHaveLength(0)

    const disabled = makeData([makeRitual()], { notificationsEnabled: false })
    expect(collectReminderCandidates(disabled, NOW)).toHaveLength(0)
  })

  it('builds a daily digest only when rituals remain', () => {
    const a = makeRitual({ id: 'a', reminderTime: null })
    const b = makeRitual({ id: 'b', order: 1, reminderTime: null })
    const data = makeData([a, b], {}, [
      {
        dateKey: TODAY,
        ritualId: 'a',
        completedAt: NOW.toISOString(),
        skipped: false,
        snoozedUntil: null
      }
    ])
    const digest = collectReminderCandidates(data, NOW).find((item) => item.kind === 'digest')
    expect(digest).toBeDefined()
    expect(digest?.at.getHours()).toBe(8)
    expect(digest?.body).toContain('One ritual')

    const allDone = makeData([a, b], {}, [
      {
        dateKey: TODAY,
        ritualId: 'a',
        completedAt: NOW.toISOString(),
        skipped: false,
        snoozedUntil: null
      },
      {
        dateKey: TODAY,
        ritualId: 'b',
        completedAt: NOW.toISOString(),
        skipped: false,
        snoozedUntil: null
      }
    ])
    expect(collectReminderCandidates(allDone, NOW).some((item) => item.kind === 'digest')).toBe(false)
  })

  it('skips the digest when it falls in quiet hours', () => {
    const data = makeData([makeRitual({ reminderTime: null })], {
      dailyDigestTime: '06:00',
      quietHours: { enabled: true, start: '22:00', end: '07:00' }
    })
    expect(collectReminderCandidates(data, NOW)).toHaveLength(0)
  })

  it('drops a digest that would stack on a ritual reminder', () => {
    const data = makeData([makeRitual({ reminderTime: '08:00' })])
    const candidates = collectReminderCandidates(data, NOW)
    expect(candidates.filter((item) => item.kind === 'digest')).toHaveLength(0)
    expect(candidates.filter((item) => item.kind === 'ritual')).toHaveLength(1)
  })
})

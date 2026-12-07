import { describe, expect, it } from 'vitest'
import type { CompletionRecord, Ritual } from '../src/shared/types'
import { ALL_DAYS } from '../src/shared/types'
import { addDateKeyDays, toDateKey } from '../src/shared/date'
import {
  computeCompletionRate,
  computeDayStat,
  computeHistoryStats,
  computeLongestStreak,
  computeOverallStreak,
  computePerfectDays,
  computeRitualStreak
} from '../src/shared/streaks'

const NOW = new Date(2026, 4, 18, 9, 30) // Monday, local
const TODAY = toDateKey(NOW)

function makeRitual(overrides: Partial<Ritual> = {}): Ritual {
  return {
    id: overrides.id ?? 'r1',
    title: 'Morning water',
    note: '',
    icon: 'droplets',
    colorTag: 'forest',
    timeOfDay: 'morning',
    reminderTime: null,
    repeatDays: overrides.repeatDays ?? [...ALL_DAYS],
    estimatedMinutes: null,
    order: overrides.order ?? 0,
    createdAt: overrides.createdAt ?? new Date(2026, 3, 20, 8).toISOString(),
    archivedAt: overrides.archivedAt ?? null,
    deletedAt: null
  }
}

function completed(dateKey: string, ritualId = 'r1'): CompletionRecord {
  return {
    dateKey,
    ritualId,
    completedAt: new Date(`${dateKey}T09:00:00`).toISOString(),
    skipped: false,
    snoozedUntil: null
  }
}

describe('streaks', () => {
  it('counts consecutive scheduled days for a ritual and grants today grace', () => {
    const ritual = makeRitual()
    const completions = [
      completed(TODAY),
      completed(addDateKeyDays(TODAY, -1)),
      completed(addDateKeyDays(TODAY, -2)),
      completed(addDateKeyDays(TODAY, -4))
    ]
    expect(computeRitualStreak(ritual, completions, NOW)).toBe(3)

    const withoutToday = completions.filter((record) => record.dateKey !== TODAY)
    expect(computeRitualStreak(ritual, withoutToday, NOW)).toBe(2)
  })

  it('skips days a ritual is not scheduled', () => {
    const mondayWednesday = makeRitual({ repeatDays: [1, 3] })
    // Monday 18 May, previous scheduled day is Wednesday 13 May.
    const completions = [completed('2026-05-18'), completed('2026-05-13'), completed('2026-05-11')]
    expect(computeRitualStreak(mondayWednesday, completions, NOW)).toBe(3)
  })

  it('computes overall and longest streaks across completion days', () => {
    const completions = [
      completed('2026-05-18'),
      completed('2026-05-17'),
      completed('2026-05-16'),
      completed('2026-05-14'),
      completed('2026-05-13'),
      completed('2026-05-12'),
      completed('2026-05-11')
    ]
    expect(computeOverallStreak(completions, NOW)).toBe(3)
    expect(computeLongestStreak(completions, NOW)).toBe(4)
  })

  it('keeps yesterday’s overall streak alive before today is done', () => {
    const completions = [completed('2026-05-17'), completed('2026-05-16')]
    expect(computeOverallStreak(completions, NOW)).toBe(2)
  })

  it('counts perfect days only when every scheduled ritual was completed', () => {
    const a = makeRitual({ id: 'a' })
    const b = makeRitual({ id: 'b', order: 1 })
    const completions = [
      completed('2026-05-17', 'a'),
      completed('2026-05-17', 'b'),
      completed('2026-05-16', 'a'),
      completed('2026-05-15', 'a'),
      completed('2026-05-15', 'b')
    ]
    expect(computePerfectDays([a, b], completions, NOW)).toBe(2)
    expect(computeDayStat(new Date(2026, 4, 17, 12), [a, b], completions).perfect).toBe(true)
    expect(computeDayStat(new Date(2026, 4, 16, 12), [a, b], completions).perfect).toBe(false)
  })

  it('calculates completion rate over the last 30 days', () => {
    const a = makeRitual({ id: 'a' })
    const completions = [
      completed(TODAY, 'a'),
      completed(addDateKeyDays(TODAY, -1), 'a'),
      completed(addDateKeyDays(TODAY, -2), 'a')
    ]
    // 3 completed out of 30 scheduled daily slots.
    const rate = computeCompletionRate([a], completions, NOW)
    expect(rate).toBeCloseTo(3 / 30)
  })

  it('preserves history for archived rituals before their archive date', () => {
    const archived = makeRitual({
      id: 'arch',
      archivedAt: new Date(2026, 4, 10, 12).toISOString()
    })
    const completions = [completed('2026-05-09', 'arch'), completed('2026-05-08', 'arch')]
    expect(computeRitualStreak(archived, completions, NOW)).toBe(2)
    expect(computeDayStat(new Date(2026, 4, 9, 12), [archived], completions).scheduled).toBe(1)
    expect(computeDayStat(new Date(2026, 4, 10, 12), [archived], completions).scheduled).toBe(0)
  })

  it('aggregates history stats without throwing on empty data', () => {
    const stats = computeHistoryStats([], [], NOW)
    expect(stats.currentStreak).toBe(0)
    expect(stats.perfectDays).toBe(0)
    expect(stats.completionRate).toBe(0)
  })
})

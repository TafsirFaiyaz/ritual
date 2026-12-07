import { describe, expect, it } from 'vitest'
import type { CompletionRecord, Ritual } from '../src/shared/types'
import { ALL_DAYS } from '../src/shared/types'
import { addDateKeyDays, toDateKey } from '../src/shared/date'
import { isRitualScheduledOn } from '../src/shared/recurrence'
import { buildDayView } from '../src/shared/today'

const NOW = new Date(2026, 4, 18, 9, 30) // Monday 18 May 2026, local time

function makeRitual(overrides: Partial<Ritual> = {}): Ritual {
  return {
    id: overrides.id ?? 'r1',
    title: overrides.title ?? 'A small ritual',
    note: overrides.note ?? '',
    icon: overrides.icon ?? 'sparkles',
    colorTag: overrides.colorTag ?? 'vermilion',
    timeOfDay: overrides.timeOfDay ?? 'morning',
    reminderTime: overrides.reminderTime ?? null,
    repeatDays: overrides.repeatDays ?? [...ALL_DAYS],
    estimatedMinutes: overrides.estimatedMinutes ?? null,
    order: overrides.order ?? 0,
    createdAt: overrides.createdAt ?? new Date(2026, 4, 1, 8).toISOString(),
    archivedAt: overrides.archivedAt ?? null,
    deletedAt: overrides.deletedAt ?? null
  }
}

describe('today list generation', () => {
  it('includes only rituals scheduled for the local weekday', () => {
    const mondayOnly = makeRitual({ id: 'mon', repeatDays: [1] })
    const weekend = makeRitual({ id: 'weekend', repeatDays: [0, 6] })
    const tuesday = makeRitual({ id: 'tue', repeatDays: [2] })
    const view = buildDayView([mondayOnly, weekend, tuesday], [], NOW)
    const ids = view.sections.flatMap((section) => section.rituals.map((ritual) => ritual.id))
    expect(ids).toEqual(['mon'])
    expect(view.total).toBe(1)
  })

  it('excludes archived and deleted rituals, and honours the creation date', () => {
    const active = makeRitual({ id: 'active' })
    const archived = makeRitual({ id: 'archived', archivedAt: new Date(2026, 4, 10).toISOString() })
    const deleted = makeRitual({ id: 'deleted', deletedAt: new Date(2026, 4, 10).toISOString() })
    const future = makeRitual({ id: 'future', createdAt: new Date(2026, 4, 19).toISOString() })
    const view = buildDayView([active, archived, deleted, future], [], NOW)
    expect(view.sections.flatMap((s) => s.rituals.map((r) => r.id))).toEqual(['active'])
    expect(isRitualScheduledOn(archived, new Date(2026, 4, 9, 9))).toBe(true)
    expect(isRitualScheduledOn(archived, NOW)).toBe(false)
  })

  it('groups into morning, afternoon, evening and anytime', () => {
    const rituals = [
      makeRitual({ id: 'e', timeOfDay: 'evening', order: 0 }),
      makeRitual({ id: 'm', timeOfDay: 'morning', order: 1 }),
      makeRitual({ id: 'a', timeOfDay: 'anytime', order: 2 }),
      makeRitual({ id: 'p', timeOfDay: 'afternoon', order: 3 })
    ]
    const view = buildDayView(rituals, [], NOW)
    expect(view.sections.map((s) => s.key)).toEqual(['morning', 'afternoon', 'evening', 'anytime'])
    expect(view.sections.map((s) => s.rituals[0]?.id)).toEqual(['m', 'p', 'e', 'a'])
  })

  it('settles completed rituals to the bottom of their group', () => {
    const rituals = [
      makeRitual({ id: 'one', order: 0 }),
      makeRitual({ id: 'two', order: 1 }),
      makeRitual({ id: 'three', order: 2 })
    ]
    const dateKey = toDateKey(NOW)
    const completions: CompletionRecord[] = [
      { dateKey, ritualId: 'one', completedAt: NOW.toISOString(), skipped: false, snoozedUntil: null }
    ]
    const view = buildDayView(rituals, completions, NOW)
    expect(view.sections[0]?.rituals.map((r) => r.id)).toEqual(['two', 'three', 'one'])
    expect(view.completed).toBe(1)
    expect(view.remaining).toBe(2)
  })

  it('resets at local midnight', () => {
    const late = new Date(2026, 4, 18, 23, 59, 30)
    const early = new Date(2026, 4, 19, 0, 0, 30)
    const ritual = makeRitual({ id: 'daily' })
    const lateKey = toDateKey(late)
    const completions: CompletionRecord[] = [
      { dateKey: lateKey, ritualId: 'daily', completedAt: late.toISOString(), skipped: false, snoozedUntil: null }
    ]
    expect(buildDayView([ritual], completions, late).completed).toBe(1)
    const tomorrow = buildDayView([ritual], completions, early)
    expect(tomorrow.dateKey).toBe(addDateKeyDays(lateKey, 1))
    expect(tomorrow.completed).toBe(0)
    expect(tomorrow.remaining).toBe(1)
  })
})

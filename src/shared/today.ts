import type {
  CompletionRecord,
  DayView,
  Ritual,
  RitualSection,
  RitualView,
  TimeOfDay
} from './types'
import { TIME_OF_DAY_LABELS, TIME_OF_DAY_ORDER } from './types'
import { toDateKey } from './date'
import { isRitualScheduledOn, isRitualActive } from './recurrence'
import { computeRitualStreak, rawCompletionMap } from './streaks'

export function buildRitualView(
  ritual: Ritual,
  completions: CompletionRecord[],
  dateKey: string,
  now: Date = new Date()
): RitualView {
  const completion =
    completions.find((record) => record.dateKey === dateKey && record.ritualId === ritual.id) ?? null
  return {
    ...ritual,
    completed: Boolean(completion?.completedAt),
    skipped: Boolean(completion?.skipped),
    completion,
    streak: computeRitualStreak(ritual, completions, now)
  }
}

export function buildDayView(
  rituals: Ritual[],
  completions: CompletionRecord[],
  date: Date = new Date()
): DayView {
  const dateKey = toDateKey(date)
  const records = rawCompletionMap(completions)
  const scheduled = rituals
    .filter((ritual) => isRitualActive(ritual) && isRitualScheduledOn(ritual, date))
    .sort((a, b) => a.order - b.order)

  const sections: RitualSection[] = TIME_OF_DAY_ORDER.map((key) => ({
    key,
    label: TIME_OF_DAY_LABELS[key],
    rituals: [],
    completed: 0,
    total: 0
  }))
  const sectionMap = new Map<TimeOfDay, RitualSection>(sections.map((section) => [section.key, section]))

  for (const ritual of scheduled) {
    const section = sectionMap.get(ritual.timeOfDay)
    if (!section) continue
    const view = buildRitualView(ritual, completions, dateKey)
    section.rituals.push(view)
    section.total += 1
    if (view.completed) section.completed += 1
  }

  for (const section of sections) {
    section.rituals.sort((a, b) => {
      const aSettled = a.completed || a.skipped ? 1 : 0
      const bSettled = b.completed || b.skipped ? 1 : 0
      return aSettled - bSettled || a.order - b.order
    })
  }

  const total = scheduled.length
  const completed = sections.reduce((sum, section) => sum + section.completed, 0)
  const skipped = scheduled.filter((ritual) => {
    const record = records.get(`${dateKey}::${ritual.id}`)
    return Boolean(record?.skipped) && !record?.completedAt
  }).length

  return {
    dateKey,
    sections,
    total,
    completed,
    skipped,
    remaining: Math.max(0, total - completed - skipped),
    ratio: total === 0 ? 0 : completed / total
  }
}

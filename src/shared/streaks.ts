import { addDays, differenceInCalendarDays, startOfDay } from 'date-fns'
import type {
  CompletionRecord,
  DayStat,
  HistoryStats,
  Ritual
} from './types'
import { addDateKeyDays, fromDateKey, toDateKey, todayKey } from './date'
import { isRitualScheduledOn, scheduledRitualsForHistory } from './recurrence'

const MAX_LOOKBACK_DAYS = 3650

export function completionMap(completions: CompletionRecord[]): Map<string, CompletionRecord> {
  const map = new Map<string, CompletionRecord>()
  for (const record of completions) {
    if (!record.completedAt) continue
    map.set(`${record.dateKey}::${record.ritualId}`, record)
  }
  return map
}

export function rawCompletionMap(completions: CompletionRecord[]): Map<string, CompletionRecord> {
  const map = new Map<string, CompletionRecord>()
  for (const record of completions) {
    map.set(`${record.dateKey}::${record.ritualId}`, record)
  }
  return map
}

export function getCompletion(
  completions: CompletionRecord[],
  dateKey: string,
  ritualId: string
): CompletionRecord | null {
  return completions.find((record) => record.dateKey === dateKey && record.ritualId === ritualId) ?? null
}

export function isCompleted(record: CompletionRecord | null | undefined): boolean {
  return Boolean(record?.completedAt)
}

export function computeRitualStreak(
  ritual: Ritual,
  completions: CompletionRecord[],
  now: Date = new Date()
): number {
  if (ritual.deletedAt) return 0
  const completed = new Set(
    completions.filter((record) => record.ritualId === ritual.id && record.completedAt).map((record) => record.dateKey)
  )
  const skipped = new Set(
    completions.filter((record) => record.ritualId === ritual.id && record.skipped).map((record) => record.dateKey)
  )
  const today = todayKey(now)
  let cursor = fromDateKey(today)

  // Archived rituals have a finite history.
  const cutoffIso = ritual.archivedAt ?? null
  if (cutoffIso) {
    const archiveKey = toDateKey(new Date(cutoffIso))
    cursor = addDays(fromDateKey(archiveKey), -1)
  }

  let streak = 0
  let seen = 0
  while (seen <= MAX_LOOKBACK_DAYS) {
    const key = toDateKey(cursor)
    if (key < toDateKey(new Date(ritual.createdAt))) break
    if (isRitualScheduledOn(ritual, cursor)) {
      if (completed.has(key)) {
        streak += 1
      } else if (key === today && !skipped.has(key)) {
        // Today is still in progress; it does not break yesterday's streak.
      } else {
        break
      }
    }
    cursor = addDays(cursor, -1)
    seen += 1
  }
  return streak
}

function completedDateKeys(completions: CompletionRecord[]): Set<string> {
  return new Set(
    completions.filter((record) => record.completedAt).map((record) => record.dateKey)
  )
}

export function computeOverallStreak(
  completions: CompletionRecord[],
  now: Date = new Date()
): number {
  const keys = completedDateKeys(completions)
  if (keys.size === 0) return 0
  let cursor = fromDateKey(todayKey(now))
  let streak = 0
  let first = true
  for (let i = 0; i <= MAX_LOOKBACK_DAYS; i += 1) {
    const key = toDateKey(cursor)
    if (keys.has(key)) {
      streak += 1
      first = false
    } else if (first) {
      // Today may not be done yet. Keep looking from yesterday.
      first = false
    } else {
      break
    }
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function computeLongestStreak(completions: CompletionRecord[], now: Date = new Date()): number {
  const keys = [...completedDateKeys(completions)].sort()
  if (keys.length === 0) return 0
  const today = todayKey(now)
  const eligible = keys.filter((key) => key <= today)
  let longest = 0
  let current = 0
  let previous: string | null = null
  for (const key of eligible) {
    if (previous === null) {
      current = 1
    } else {
      current = addDateKeyDays(previous, 1) === key ? current + 1 : 1
    }
    longest = Math.max(longest, current)
    previous = key
  }
  return longest
}

export function computeDayStat(
  date: Date,
  rituals: Ritual[],
  completions: CompletionRecord[]
): DayStat {
  const dateKey = toDateKey(date)
  const scheduled = scheduledRitualsForHistory(rituals, date)
  const records = completions.filter((record) => record.dateKey === dateKey)
  const completed = scheduled.filter((ritual) =>
    records.some((record) => record.ritualId === ritual.id && record.completedAt)
  ).length
  const skipped = scheduled.filter((ritual) =>
    records.some((record) => record.ritualId === ritual.id && record.skipped)
  ).length
  return {
    dateKey,
    scheduled: scheduled.length,
    completed,
    skipped,
    pending: Math.max(0, scheduled.length - completed - skipped),
    ratio: scheduled.length === 0 ? 0 : completed / scheduled.length,
    perfect: scheduled.length > 0 && completed === scheduled.length
  }
}

function earliestRelevantDate(rituals: Ritual[], completions: CompletionRecord[]): Date {
  const keys: string[] = []
  for (const ritual of rituals) keys.push(toDateKey(new Date(ritual.createdAt)))
  for (const record of completions) keys.push(record.dateKey)
  keys.sort()
  return fromDateKey(keys[0] ?? todayKey())
}

export function computePerfectDays(
  rituals: Ritual[],
  completions: CompletionRecord[],
  now: Date = new Date()
): number {
  const first = earliestRelevantDate(rituals, completions)
  const today = startOfDay(now)
  const span = Math.min(MAX_LOOKBACK_DAYS, Math.max(0, differenceInCalendarDays(today, first)))
  let perfect = 0
  for (let i = 0; i <= span; i += 1) {
    const date = addDays(first, i)
    if (toDateKey(date) > toDateKey(today)) break
    const stat = computeDayStat(date, rituals, completions)
    if (stat.perfect) perfect += 1
  }
  return perfect
}

export function computeCompletionRate(
  rituals: Ritual[],
  completions: CompletionRecord[],
  now: Date = new Date(),
  days = 30
): number {
  let scheduledTotal = 0
  let completedTotal = 0
  const today = startOfDay(now)
  for (let i = days - 1; i >= 0; i -= 1) {
    const stat = computeDayStat(addDays(today, -i), rituals, completions)
    scheduledTotal += stat.scheduled
    completedTotal += stat.completed
  }
  return scheduledTotal === 0 ? 0 : completedTotal / scheduledTotal
}

export function computeHistoryStats(
  rituals: Ritual[],
  completions: CompletionRecord[],
  now: Date = new Date()
): HistoryStats {
  const completed = completions.filter((record) => record.completedAt)
  let scheduledTotal = 0
  let completedTotal = 0
  let daysTracked = 0
  const first = earliestRelevantDate(rituals, completions)
  const today = startOfDay(now)
  const span = Math.min(MAX_LOOKBACK_DAYS, Math.max(0, differenceInCalendarDays(today, first)))
  for (let i = 0; i <= span; i += 1) {
    const stat = computeDayStat(addDays(first, i), rituals, completions)
    scheduledTotal += stat.scheduled
    completedTotal += stat.completed
    if (stat.scheduled > 0) daysTracked += 1
  }
  return {
    currentStreak: computeOverallStreak(completions, now),
    longestStreak: computeLongestStreak(completions, now),
    perfectDays: computePerfectDays(rituals, completions, now),
    completionRate: computeCompletionRate(rituals, completions, now),
    completedTotal,
    scheduledTotal,
    daysTracked
  }
}

export function buildRhythm(
  rituals: Ritual[],
  completions: CompletionRecord[],
  now: Date = new Date(),
  days = 30
): DayStat[] {
  const today = startOfDay(now)
  const result: DayStat[] = []
  for (let i = days - 1; i >= 0; i -= 1) {
    result.push(computeDayStat(addDays(today, -i), rituals, completions))
  }
  return result
}

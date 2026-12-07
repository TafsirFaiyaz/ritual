import type { Ritual } from './types'
import { WEEKDAY_NAMES, ALL_DAYS, WEEKDAYS, WEEKENDS } from './types'
import { fromDateKey, toDateKey } from './date'

export function ritualStartKey(ritual: Ritual): string {
  return toDateKey(new Date(ritual.createdAt))
}

/** Last local day the ritual is still part of the plan (inclusive), or null. */
export function ritualEndKey(ritual: Ritual): string | null {
  const candidates = [ritual.archivedAt, ritual.deletedAt ?? null].filter(
    (value): value is string => typeof value === 'string' && value.length > 0
  )
  if (candidates.length === 0) return null
  const keys = candidates.map((iso) => toDateKey(new Date(iso))).sort()
  return keys[0] ?? null
}

export function isRitualActive(ritual: Ritual): boolean {
  return !ritual.archivedAt && !ritual.deletedAt
}

export function isRitualScheduledOn(ritual: Ritual, date: Date): boolean {
  if (!Array.isArray(ritual.repeatDays) || ritual.repeatDays.length === 0) return false
  const dateKey = toDateKey(date)
  if (dateKey < ritualStartKey(ritual)) return false
  const endKey = ritualEndKey(ritual)
  if (endKey !== null && dateKey >= endKey) return false
  return ritual.repeatDays.includes(fromDateKey(dateKey).getDay())
}

export function scheduledRitualsOn(rituals: Ritual[], date: Date): Ritual[] {
  return rituals
    .filter((ritual) => !ritual.deletedAt && !ritual.archivedAt && isRitualScheduledOn(ritual, date))
    .sort((a, b) => a.order - b.order)
}

/** Includes archived and soft-deleted rituals for dates before their cutoff. */
export function scheduledRitualsForHistory(rituals: Ritual[], date: Date): Ritual[] {
  return rituals
    .filter((ritual) => isRitualScheduledOn(ritual, date))
    .sort((a, b) => a.order - b.order)
}

export function repeatDaysLabel(days: number[]): string {
  const unique = [...new Set(days)].sort((a, b) => a - b)
  if (unique.length === 0) return 'Never'
  if (unique.length === 7) return 'Every day'
  if (unique.length === 5 && unique.every((day) => WEEKDAYS.includes(day))) return 'Weekdays'
  if (unique.length === 2 && unique.every((day) => WEEKENDS.includes(day))) return 'Weekends'
  return unique.map((day) => WEEKDAY_NAMES[day]?.slice(0, 3) ?? '').join(', ')
}

export function repeatPreset(days: number[]): 'every' | 'weekdays' | 'weekends' | 'custom' {
  const unique = [...new Set(days)].sort((a, b) => a - b)
  if (unique.length === 7) return 'every'
  if (unique.length === 5 && unique.every((day) => WEEKDAYS.includes(day))) return 'weekdays'
  if (unique.length === 2 && unique.every((day) => WEEKENDS.includes(day))) return 'weekends'
  return 'custom'
}

export function sortByOrder(rituals: Ritual[]): Ritual[] {
  return [...rituals].sort((a, b) => a.order - b.order)
}

export { ALL_DAYS, WEEKDAYS, WEEKENDS }

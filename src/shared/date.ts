import { addDays, format, parse } from 'date-fns'

/** Local calendar date key. Never a UTC ISO slice. */
export function toDateKey(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/** Parse a date key into local noon, avoiding DST edges around midnight. */
export function fromDateKey(dateKey: string): Date {
  const parsed = parse(dateKey, 'yyyy-MM-dd', new Date())
  parsed.setHours(12, 0, 0, 0)
  return parsed
}

export function todayKey(now: Date = new Date()): string {
  return toDateKey(now)
}

export function addDateKeyDays(dateKey: string, days: number): string {
  return toDateKey(addDays(fromDateKey(dateKey), days))
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = parse(value, 'yyyy-MM-dd', new Date())
  return !Number.isNaN(date.getTime()) && format(date, 'yyyy-MM-dd') === value
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return toDateKey(a) === toDateKey(b)
}

export function startOfLocalDay(date: Date): Date {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

export function nextLocalMidnight(now: Date = new Date()): Date {
  return addDays(startOfLocalDay(now), 1)
}

/** Minutes since local midnight for an HH:mm value, or null when invalid. */
export function parseTimeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function isValidTimeOfDay(value: unknown): value is string {
  return typeof value === 'string' && parseTimeToMinutes(value) !== null
}

export function timeOnDate(date: Date, time: string): Date {
  const minutes = parseTimeToMinutes(time) ?? 0
  const result = new Date(date)
  result.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  return result
}

export function formatTime12(time: string | null): string {
  if (!time) return ''
  const minutes = parseTimeToMinutes(time)
  if (minutes === null) return time
  const hours24 = Math.floor(minutes / 60)
  const minute = minutes % 60
  const suffix = hours24 >= 12 ? 'PM' : 'AM'
  const hour = hours24 % 12 === 0 ? 12 : hours24 % 12
  return `${hour}:${String(minute).padStart(2, '0')} ${suffix}`
}

export function formatMinutes(minutes: number | null): string {
  if (minutes === null || minutes <= 0) return ''
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`
}

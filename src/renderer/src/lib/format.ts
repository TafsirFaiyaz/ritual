import { format } from 'date-fns'
import type { ColorTag, Ritual, TimeOfDay } from '@shared/types'
import { formatTime12, formatMinutes } from '@shared/date'
import { repeatDaysLabel } from '@shared/recurrence'

export function greeting(date: Date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning.'
  if (hour < 17) return 'Good afternoon.'
  return 'Good evening.'
}

export function defaultSectionFor(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours()
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}

export function greetingLine(completed: number, total: number, remaining: number): string {
  if (total === 0) return 'A fresh page. Add one small thing when you are ready.'
  if (completed === total) return 'Everything is tended. The rest of the day is yours.'
  if (completed === 0) return 'A quiet start. Begin wherever you like.'
  if (remaining === 1) return `${completed} kept. One small thing still waiting — no hurry.`
  return `${completed} kept. ${remaining} still waiting — no hurry.`
}

export function longDate(date: Date): string {
  return format(date, 'd MMMM yyyy')
}

export function shortDate(date: Date): string {
  return format(date, 'EEE d MMM')
}

export function scheduleSummary(ritual: Ritual): string {
  const pieces = [repeatDaysLabel(ritual.repeatDays)]
  if (ritual.reminderTime) pieces.push(formatTime12(ritual.reminderTime))
  if (ritual.estimatedMinutes) pieces.push(formatMinutes(ritual.estimatedMinutes))
  return pieces.join(' · ')
}

export function colorTagVar(tag: ColorTag): string {
  switch (tag) {
    case 'forest':
      return 'var(--forest)'
    case 'gold':
      return 'var(--gold)'
    case 'ink':
      return 'var(--ink)'
    case 'muted':
      return 'var(--muted-soft)'
    default:
      return 'var(--accent)'
  }
}

export function colorTagLabel(tag: ColorTag): string {
  return tag.charAt(0).toUpperCase() + tag.slice(1)
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
      .replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
      .replace(/^Error: /, '')
  }
  return 'Something went wrong. Please try again.'
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return count === 1 ? singular : pluralForm
}

export function minutesLabel(minutes: number | null): string {
  return formatMinutes(minutes)
}

import { addDays, startOfDay } from 'date-fns'
import type {
  AppData,
  CompletionRecord,
  QuietHours,
  ReminderCandidate,
  Ritual,
  SnoozeOption
} from './types'
import { TIME_OF_DAY_LABELS } from './types'
import {
  fromDateKey,
  parseTimeToMinutes,
  timeOnDate,
  toDateKey,
  todayKey
} from './date'
import { isRitualActive, isRitualScheduledOn } from './recurrence'

export const REMINDER_GRACE_MS = 90_000

export function isWithinQuietHours(at: Date, quiet: QuietHours): boolean {
  if (!quiet.enabled) return false
  const start = parseTimeToMinutes(quiet.start)
  const end = parseTimeToMinutes(quiet.end)
  if (start === null || end === null || start === end) return false
  const minutes = at.getHours() * 60 + at.getMinutes()
  if (start < end) return minutes >= start && minutes < end
  return minutes >= start || minutes < end
}

/** Move a moment forward to the first instant outside quiet hours. */
export function moveOutOfQuietHours(at: Date, quiet: QuietHours): Date {
  if (!quiet.enabled) return at
  const end = parseTimeToMinutes(quiet.end)
  if (end === null) return at
  let candidate = new Date(at)
  let guard = 0
  while (isWithinQuietHours(candidate, quiet) && guard < 8) {
    const quietStart = parseTimeToMinutes(quiet.start)
    const endMinutes = end
    if (quietStart !== null && endMinutes <= quietStart) {
      // Overnight window: if we are after the start, the end is tomorrow.
      const minutes = candidate.getHours() * 60 + candidate.getMinutes()
      const target = new Date(candidate)
      if (minutes >= quietStart) target.setDate(target.getDate() + 1)
      target.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0)
      candidate = target
    } else {
      const target = new Date(candidate)
      target.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0)
      candidate = target
    }
    guard += 1
  }
  return candidate
}

export function snoozeUntil(
  option: SnoozeOption,
  ritual: Pick<Ritual, 'reminderTime'>,
  now: Date,
  quiet: QuietHours
): Date {
  let at: Date
  if (option === '10m') {
    at = new Date(now.getTime() + 10 * 60 * 1000)
  } else if (option === '1h') {
    at = new Date(now.getTime() + 60 * 60 * 1000)
  } else {
    const tomorrow = addDays(startOfDay(now), 1)
    at = timeOnDate(tomorrow, ritual.reminderTime ?? '09:00')
  }
  return moveOutOfQuietHours(at, quiet)
}

function reminderBody(ritual: Ritual): string {
  if (ritual.note.trim()) return ritual.note.trim()
  return `A quiet reminder for your ${TIME_OF_DAY_LABELS[ritual.timeOfDay].toLowerCase()}.`
}

function findFutureSnooze(
  ritualId: string,
  completions: CompletionRecord[],
  now: Date
): CompletionRecord | null {
  const records = completions
    .filter(
      (record) =>
        record.ritualId === ritualId &&
        !record.completedAt &&
        record.snoozedUntil !== null &&
        new Date(record.snoozedUntil).getTime() > now.getTime()
    )
    .sort((a, b) => new Date(a.snoozedUntil ?? 0).getTime() - new Date(b.snoozedUntil ?? 0).getTime())
  return records[0] ?? null
}

/**
 * All reminders relevant to today (plus persisted snoozes that may land
 * tomorrow). The scheduler decides which are due, and never fires during quiet
 * hours.
 */
export function collectReminderCandidates(
  data: Pick<AppData, 'rituals' | 'completions' | 'settings'>,
  now: Date
): ReminderCandidate[] {
  const { settings } = data
  if (!settings.onboardingComplete || !settings.notificationsEnabled || settings.remindersPaused) {
    return []
  }

  const today = todayKey(now)
  const candidates: ReminderCandidate[] = []
  const scheduledToday = data.rituals
    .filter((ritual) => isRitualActive(ritual) && isRitualScheduledOn(ritual, now))
    .sort((a, b) => a.order - b.order)

  for (const ritual of scheduledToday) {
    const todayRecord =
      data.completions.find((record) => record.dateKey === today && record.ritualId === ritual.id) ?? null
    if (todayRecord?.completedAt || todayRecord?.skipped) continue

    const futureSnooze = findFutureSnooze(ritual.id, data.completions, now)
    if (futureSnooze?.snoozedUntil) {
      const at = new Date(futureSnooze.snoozedUntil)
      if (
        at.getTime() > now.getTime() &&
        isRitualScheduledOn(ritual, at) &&
        !isWithinQuietHours(at, settings.quietHours)
      ) {
        candidates.push({
          key: `snooze:${ritual.id}:${futureSnooze.dateKey}:${at.toISOString()}`,
          kind: 'snooze',
          at,
          ritualId: ritual.id,
          dateKey: toDateKey(at),
          title: ritual.title,
          body: 'Snoozed for later — still waiting, gently.'
        })
      }
      continue
    }

    if (!ritual.reminderTime) continue
    const at = timeOnDate(fromDateKey(today), ritual.reminderTime)
    if (isWithinQuietHours(at, settings.quietHours)) continue
    candidates.push({
      key: `ritual:${ritual.id}:${today}:${ritual.reminderTime}`,
      kind: 'ritual',
      at,
      ritualId: ritual.id,
      dateKey: today,
      title: ritual.title,
      body: reminderBody(ritual)
    })
  }

  if (settings.dailyDigestTime) {
    const at = timeOnDate(fromDateKey(today), settings.dailyDigestTime)
    if (!isWithinQuietHours(at, settings.quietHours)) {
      const remaining = scheduledToday.filter((ritual) => {
        const record = data.completions.find(
          (entry) => entry.dateKey === today && entry.ritualId === ritual.id
        )
        return !record?.completedAt && !record?.skipped
      }).length
      if (remaining > 0) {
        const sameMinute = candidates.some(
          (candidate) =>
            candidate.at.getHours() === at.getHours() &&
            candidate.at.getMinutes() === at.getMinutes()
        )
        if (!sameMinute) {
          candidates.push({
            key: `digest:${today}`,
            kind: 'digest',
            at,
            ritualId: null,
            dateKey: today,
            title: 'Your rituals, quietly',
            body:
              remaining === 1
                ? `One ritual is still waiting today, out of ${scheduledToday.length}.`
                : `${remaining} of ${scheduledToday.length} rituals are still waiting today.`
          })
        }
      }
    }
  }

  return candidates.sort((a, b) => a.at.getTime() - b.at.getTime())
}

/** The next reminder at or after `now` (allowing a small catch-up window). */
export function nextReminder(
  candidates: ReminderCandidate[],
  now: Date,
  graceMs = 0
): ReminderCandidate | null {
  return (
    candidates.find((candidate) => candidate.at.getTime() >= now.getTime() - graceMs) ?? null
  )
}

export function dueReminders(
  candidates: ReminderCandidate[],
  now: Date,
  graceMs = REMINDER_GRACE_MS,
  horizonMs = 1000
): ReminderCandidate[] {
  return candidates.filter((candidate) => {
    const delta = candidate.at.getTime() - now.getTime()
    return delta <= horizonMs && delta >= -graceMs
  })
}

export function reminderTimeOrFallback(ritual: Pick<Ritual, 'reminderTime'>, fallback: string): string {
  return ritual.reminderTime ?? fallback
}

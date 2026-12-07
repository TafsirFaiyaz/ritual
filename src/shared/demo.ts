import { addDays } from 'date-fns'
import type { AppData, ColorTag, CompletionRecord, Ritual, TimeOfDay } from './types'
import { ALL_DAYS, SCHEMA_VERSION } from './types'
import { createDefaultData, newId } from './defaults'
import { fromDateKey, timeOnDate, toDateKey } from './date'
import { isRitualScheduledOn } from './recurrence'

interface DemoRitual {
  title: string
  note: string
  icon: string
  colorTag: ColorTag
  timeOfDay: TimeOfDay
  reminderTime: string | null
  estimatedMinutes: number | null
  repeatDays?: number[]
  archivedDaysAgo?: number
}

const DEMO_RITUALS: DemoRitual[] = [
  {
    title: 'Glass of water',
    note: 'Before coffee, before screens.',
    icon: 'droplets',
    colorTag: 'forest',
    timeOfDay: 'morning',
    reminderTime: null,
    estimatedMinutes: 1
  },
  {
    title: 'Stretch before the day',
    note: 'Five slow minutes. Let your shoulders drop.',
    icon: 'sun',
    colorTag: 'gold',
    timeOfDay: 'morning',
    reminderTime: null,
    estimatedMinutes: 5
  },
  {
    title: 'Three lines in the notebook',
    note: 'No editing. Just begin.',
    icon: 'pen-line',
    colorTag: 'ink',
    timeOfDay: 'morning',
    reminderTime: null,
    estimatedMinutes: 5
  },
  {
    title: 'A walk without headphones',
    note: 'Notice the weather before the news.',
    icon: 'footprints',
    colorTag: 'forest',
    timeOfDay: 'afternoon',
    reminderTime: '14:30',
    estimatedMinutes: 20
  },
  {
    title: 'One deep work block',
    note: 'Phone in another room. One tab open.',
    icon: 'timer',
    colorTag: 'vermilion',
    timeOfDay: 'afternoon',
    reminderTime: '13:00',
    estimatedMinutes: 90
  },
  {
    title: 'Tidy for ten minutes',
    note: 'Surfaces first, then the floor.',
    icon: 'sparkles',
    colorTag: 'gold',
    timeOfDay: 'evening',
    reminderTime: null,
    estimatedMinutes: 10
  },
  {
    title: 'Read ten pages',
    note: 'Paper, if you can.',
    icon: 'book-open',
    colorTag: 'forest',
    timeOfDay: 'evening',
    reminderTime: '21:30',
    estimatedMinutes: 20
  },
  {
    title: 'Phone away by nine',
    note: 'It will still be there tomorrow.',
    icon: 'smartphone-off',
    colorTag: 'ink',
    timeOfDay: 'evening',
    reminderTime: '21:00',
    estimatedMinutes: 1
  },
  {
    title: 'Water the plants',
    note: 'The quiet ones by the window.',
    icon: 'leaf',
    colorTag: 'forest',
    timeOfDay: 'anytime',
    reminderTime: null,
    estimatedMinutes: 3,
    repeatDays: [1, 4]
  },
  {
    title: 'Morning pages',
    note: 'Three longhand pages, before the world.',
    icon: 'feather',
    colorTag: 'muted',
    timeOfDay: 'morning',
    reminderTime: null,
    estimatedMinutes: 15,
    archivedDaysAgo: 9
  }
]

export function buildDemoData(now: Date = new Date()): AppData {
  const base = createDefaultData(now)
  const start = addDays(now, -46)
  const rituals: Ritual[] = DEMO_RITUALS.map((demo, index) => {
    const archivedAt =
      demo.archivedDaysAgo === undefined
        ? null
        : addDays(now, -demo.archivedDaysAgo).toISOString()
    return {
      id: newId(),
      title: demo.title,
      note: demo.note,
      icon: demo.icon,
      colorTag: demo.colorTag,
      timeOfDay: demo.timeOfDay,
      reminderTime: demo.reminderTime,
      repeatDays: [...(demo.repeatDays ?? ALL_DAYS)],
      estimatedMinutes: demo.estimatedMinutes,
      order: index,
      createdAt: start.toISOString(),
      archivedAt,
      deletedAt: null
    }
  })

  const completions: CompletionRecord[] = []
  const todayKeyValue = toDateKey(now)

  for (let daysAgo = 46; daysAgo >= 0; daysAgo -= 1) {
    const date = addDays(now, -daysAgo)
    const dateKey = toDateKey(date)
    const scheduled = rituals.filter((ritual) => isRitualScheduledOn(ritual, date))
    if (scheduled.length === 0) continue

    const guaranteed = (daysAgo >= 1 && daysAgo <= 14) || (daysAgo >= 20 && daysAgo <= 36)
    const perfect = daysAgo % 11 === 3
    const isToday = dateKey === todayKeyValue

    scheduled.forEach((ritual, index) => {
      let completed = false
      let skipped = false
      if (isToday) {
        completed = index < 3
      } else if (perfect) {
        completed = true
      } else if (index === 0 && guaranteed) {
        completed = true
      } else if (daysAgo === 6 && index === scheduled.length - 1) {
        skipped = true
      } else {
        completed =
          (daysAgo * 3 + index * 5) % 7 !== 0 && (daysAgo + index) % 6 !== 0
      }
      if (!completed && !skipped) return
      const completedAt = completed
        ? isToday
          ? new Date(now.getTime() - (14 - index * 4) * 60_000).toISOString()
          : timeOnDate(fromDateKey(dateKey), ritual.reminderTime ?? '09:00').toISOString()
        : null
      completions.push({
        dateKey,
        ritualId: ritual.id,
        completedAt,
        skipped,
        snoozedUntil: null
      })
    })
  }

  return {
    ...base,
    schemaVersion: SCHEMA_VERSION,
    rituals,
    completions,
    settings: {
      ...base.settings,
      theme: 'light',
      accent: 'vermilion',
      dailyDigestTime: '08:00',
      notificationsEnabled: true,
      quietHours: { enabled: true, start: '22:00', end: '07:00' },
      onboardingComplete: true,
      schemaVersion: SCHEMA_VERSION
    }
  }
}

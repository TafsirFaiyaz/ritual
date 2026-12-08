import { addDays } from 'date-fns'
import type {
  Alarm,
  AppData,
  ColorTag,
  CompletionRecord,
  JournalEntry,
  JournalMood,
  LibraryItem,
  Ritual,
  StashItem,
  TimeOfDay
} from './types'
import { ALL_DAYS, SCHEMA_VERSION, WEEKDAYS, WEEKENDS } from './types'
import { createDefaultData, newId } from './defaults'
import { fromDateKey, timeOnDate, toDateKey } from './date'
import { isRitualScheduledOn } from './recurrence'
import { DEMO_DUSK_IMAGE, DEMO_MOSS_IMAGE } from './demoImages'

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

interface DemoJournal {
  daysAgo: number
  title: string
  body: string
  mood: JournalMood
}

const DEMO_JOURNAL: DemoJournal[] = [
  {
    daysAgo: 0,
    title: 'Slow light',
    body: 'Woke before the alarm and let the room stay quiet for a while. Watered the plants, made coffee without checking anything. The morning felt longer than usual, in the good way.\n\nI want to remember this: nothing had to be earned first.',
    mood: 'steady'
  },
  {
    daysAgo: 1,
    title: 'The long walk',
    body: 'Took the walk without headphones again. Heard a busker two streets over and stood there for the whole song. Came home with the melody still in my head and no idea what it was called.',
    mood: 'bright'
  },
  {
    daysAgo: 3,
    title: 'A harder afternoon',
    body: 'Too many tabs, too many small things half-finished. Closed the laptop at four and sat by the window instead. Not every day needs to be solved.',
    mood: 'heavy'
  },
  {
    daysAgo: 6,
    title: 'Dinner at home',
    body: 'Cooked the same thing I always cook and it was better than usual. Sat at the table instead of the sofa. Small change, worth keeping.',
    mood: 'grateful'
  },
  {
    daysAgo: 11,
    title: 'Rain all day',
    body: 'The kind of rain that makes the whole city sound softer. Read on the floor with a blanket. Did nothing useful and do not regret it.',
    mood: 'steady'
  }
]

interface DemoLibrary {
  kind: 'link' | 'note'
  title: string
  url?: string
  note: string
  image?: 'dusk' | 'moss'
  pinned?: boolean
  daysAgo: number
}

const DEMO_LIBRARY: DemoLibrary[] = [
  {
    kind: 'link',
    title: 'The Marginalian',
    url: 'https://www.themarginalian.org',
    note: 'Essays on art, science and the inner life. The good kind of rabbit hole for a Sunday morning.',
    pinned: true,
    daysAgo: 2
  },
  {
    kind: 'note',
    title: 'Rules for a quiet studio',
    note: 'One surface clear. One tab open. The phone in another room. Start before you feel ready — the feeling follows the work.',
    image: 'dusk',
    pinned: true,
    daysAgo: 5
  },
  {
    kind: 'link',
    title: 'Are.na — channels',
    url: 'https://www.are.na',
    note: 'For collecting images and fragments without the noise of a feed. A shelf, not a stream.',
    daysAgo: 8
  },
  {
    kind: 'note',
    title: 'Soup for the grey days',
    note: 'Onion, garlic, a lot of ginger. Lentils. Whatever greens are wilting in the drawer. Lemon at the end, always lemon at the end.',
    image: 'moss',
    daysAgo: 12
  },
  {
    kind: 'link',
    title: 'The Public Domain Review',
    url: 'https://publicdomainreview.org',
    note: 'Odd, beautiful things that have outlived their copyright. A place to wander when the day feels too tidy.',
    daysAgo: 17
  },
  {
    kind: 'note',
    title: 'A line to come back to',
    note: '“Attention is the beginning of devotion.” — Mary Oliver. Taped above the desk, and still true.',
    daysAgo: 24
  }
]

interface DemoStash {
  name: string
  location: string
  container: string
  note: string
  seenDaysAgo: number
  image?: 'dusk' | 'moss'
  borrowedBy?: string
  borrowedDaysAgo?: number
}

const DEMO_STASH: DemoStash[] = [
  {
    name: 'Passport',
    location: 'Study',
    container: 'Fireproof box',
    note: 'In the blue folder with the birth certificates.',
    seenDaysAgo: 212
  },
  {
    name: 'Spare keys',
    location: 'Hallway',
    container: 'Key hook by the door',
    note: 'Front door and the bike lock. The little brass one is the shed.',
    seenDaysAgo: 4
  },
  {
    name: 'Warranty folder',
    location: 'Study',
    container: 'Filing cabinet, bottom drawer',
    note: 'Boiler, washing machine and the new mattress.',
    seenDaysAgo: 63
  },
  {
    name: 'Drill',
    location: 'Shed',
    container: 'Shelf above the workbench',
    note: 'Two batteries. The chuck key is taped inside the lid.',
    seenDaysAgo: 18,
    borrowedBy: 'Sam',
    borrowedDaysAgo: 12
  },
  {
    name: 'Tent poles',
    location: 'Loft',
    container: 'Grey duffel bag',
    note: 'The long bag behind the water tank. Bring the mallet too.',
    seenDaysAgo: 141,
    image: 'dusk'
  },
  {
    name: 'Camping stove',
    location: 'Loft',
    container: 'Green crate',
    note: 'Gas canister is half full. There is a spare in the shed.',
    seenDaysAgo: 141,
    image: 'moss'
  },
  {
    name: 'HDMI cable',
    location: 'Living room',
    container: 'Drawer under the TV',
    note: 'The longer one, for the projector.',
    seenDaysAgo: 33
  },
  {
    name: 'Bike lock',
    location: 'Hallway',
    container: 'Basket under the coats',
    note: 'Combination is the year we moved in.',
    seenDaysAgo: 9
  }
]

interface DemoAlarm {
  label: string
  time: string
  repeatDays: number[]
  daysAhead?: number
  enabled?: boolean
}

const DEMO_ALARMS: DemoAlarm[] = [
  {
    label: 'Morning light',
    time: '06:45',
    repeatDays: [...WEEKDAYS]
  },
  {
    label: 'Stretch and water',
    time: '09:30',
    repeatDays: [...WEEKENDS]
  },
  {
    label: 'Evening pages',
    time: '21:15',
    repeatDays: [...ALL_DAYS]
  },
  {
    label: 'Call the plumber',
    time: '09:00',
    repeatDays: [],
    daysAhead: 1
  },
  {
    label: 'Deep work block',
    time: '13:00',
    repeatDays: [...WEEKDAYS],
    enabled: false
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

  const journal: JournalEntry[] = DEMO_JOURNAL.map((entry) => {
    const date = addDays(now, -entry.daysAgo)
    const stamp = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 21, 10)
    return {
      id: newId(),
      dateKey: toDateKey(date),
      title: entry.title,
      body: entry.body,
      mood: entry.mood,
      createdAt: stamp.toISOString(),
      updatedAt: stamp.toISOString()
    }
  })

  const library: LibraryItem[] = DEMO_LIBRARY.map((entry) => {
    const created = addDays(now, -entry.daysAgo)
    const stamp = new Date(created.getFullYear(), created.getMonth(), created.getDate(), 10, 20)
    return {
      id: newId(),
      kind: entry.kind,
      title: entry.title,
      url: entry.url ?? null,
      note: entry.note,
      image:
        entry.image === 'dusk'
          ? DEMO_DUSK_IMAGE
          : entry.image === 'moss'
            ? DEMO_MOSS_IMAGE
            : null,
      pinned: Boolean(entry.pinned),
      createdAt: stamp.toISOString(),
      updatedAt: stamp.toISOString()
    }
  })

  const stash: StashItem[] = DEMO_STASH.map((entry) => {
    const seen = addDays(now, -entry.seenDaysAgo)
    const seenStamp = new Date(seen.getFullYear(), seen.getMonth(), seen.getDate(), 11, 40)
    const borrowed = entry.borrowedDaysAgo === undefined ? seen : addDays(now, -entry.borrowedDaysAgo)
    const borrowedStamp = new Date(
      borrowed.getFullYear(),
      borrowed.getMonth(),
      borrowed.getDate(),
      17,
      15
    )
    return {
      id: newId(),
      name: entry.name,
      location: entry.location,
      container: entry.container,
      note: entry.note,
      image:
        entry.image === 'dusk'
          ? DEMO_DUSK_IMAGE
          : entry.image === 'moss'
            ? DEMO_MOSS_IMAGE
            : null,
      lastSeenAt: seenStamp.toISOString(),
      borrowedBy: entry.borrowedBy ?? null,
      borrowedAt: entry.borrowedBy ? borrowedStamp.toISOString() : null,
      createdAt: seenStamp.toISOString(),
      updatedAt: seenStamp.toISOString()
    }
  })

  const alarms: Alarm[] = DEMO_ALARMS.map((entry) => {
    const stamp = addDays(now, -(entry.daysAhead ?? 0)).toISOString()
    return {
      id: newId(),
      label: entry.label,
      time: entry.time,
      dateKey:
        entry.repeatDays.length === 0 ? toDateKey(addDays(now, entry.daysAhead ?? 1)) : null,
      repeatDays: [...entry.repeatDays],
      enabled: entry.enabled ?? true,
      snoozedUntil: null,
      lastFiredAt: null,
      createdAt: start.toISOString(),
      updatedAt: stamp
    }
  })

  return {
    ...base,
    schemaVersion: SCHEMA_VERSION,
    rituals,
    completions,
    journal,
    library,
    stash,
    alarms,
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

import type { ColorTag, PackId, Ritual, TimeOfDay } from './types'
import { ALL_DAYS } from './types'
import { newId } from './defaults'

export interface StarterRitual {
  title: string
  note: string
  icon: string
  colorTag: ColorTag
  timeOfDay: TimeOfDay
  reminderTime?: string | null
  estimatedMinutes?: number | null
}

export interface StarterPack {
  id: PackId
  name: string
  eyebrow: string
  description: string
  rituals: StarterRitual[]
}

export const STARTER_PACKS: StarterPack[] = [
  {
    id: 'morning',
    name: 'Morning',
    eyebrow: 'Begin softly',
    description: 'A few unhurried things before the day asks for your attention.',
    rituals: [
      {
        title: 'Glass of water',
        note: 'Before coffee, before screens.',
        icon: 'droplets',
        colorTag: 'forest',
        timeOfDay: 'morning',
        estimatedMinutes: 1
      },
      {
        title: 'Stretch for five minutes',
        note: 'Let your shoulders drop.',
        icon: 'sun',
        colorTag: 'gold',
        timeOfDay: 'morning',
        estimatedMinutes: 5
      },
      {
        title: 'Make the bed',
        note: 'A small act of order.',
        icon: 'bed',
        colorTag: 'muted',
        timeOfDay: 'morning',
        estimatedMinutes: 3
      },
      {
        title: 'Step outside',
        note: 'Even just to the doorstep.',
        icon: 'footprints',
        colorTag: 'forest',
        timeOfDay: 'morning',
        reminderTime: '07:30',
        estimatedMinutes: 5
      },
      {
        title: 'Three lines in a notebook',
        note: 'No editing. Just begin.',
        icon: 'pen-line',
        colorTag: 'ink',
        timeOfDay: 'morning',
        estimatedMinutes: 5
      }
    ]
  },
  {
    id: 'deep-work',
    name: 'Deep Work',
    eyebrow: 'Protect the quiet',
    description: 'A simple shell around the hours that need your full attention.',
    rituals: [
      {
        title: "Choose the day's one thing",
        note: 'If nothing else happens, this is enough.',
        icon: 'target',
        colorTag: 'gold',
        timeOfDay: 'morning',
        estimatedMinutes: 5
      },
      {
        title: 'Phone in another room',
        note: 'Distance is kinder than willpower.',
        icon: 'smartphone-off',
        colorTag: 'ink',
        timeOfDay: 'morning',
        estimatedMinutes: 1
      },
      {
        title: 'Ninety-minute focus block',
        note: 'One tab, one task, one cup of something warm.',
        icon: 'timer',
        colorTag: 'forest',
        timeOfDay: 'morning',
        reminderTime: '09:30',
        estimatedMinutes: 90
      },
      {
        title: 'Walk without headphones',
        note: 'Let the afternoon arrive on its own.',
        icon: 'footprints',
        colorTag: 'gold',
        timeOfDay: 'afternoon',
        estimatedMinutes: 15
      },
      {
        title: 'Shut down work deliberately',
        note: 'Close the tabs. Name what can wait.',
        icon: 'power',
        colorTag: 'ink',
        timeOfDay: 'evening',
        estimatedMinutes: 5
      }
    ]
  },
  {
    id: 'wind-down',
    name: 'Wind Down',
    eyebrow: 'End the day well',
    description: 'Small signals that tell your body the day is closing.',
    rituals: [
      {
        title: 'Tidy for ten minutes',
        note: 'Surfaces first, then the floor.',
        icon: 'sparkles',
        colorTag: 'gold',
        timeOfDay: 'evening',
        estimatedMinutes: 10
      },
      {
        title: 'Dim the lights',
        note: 'Let the room get quieter too.',
        icon: 'lamp',
        colorTag: 'gold',
        timeOfDay: 'evening',
        estimatedMinutes: 1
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
        title: "One thing I'm grateful for",
        note: 'Small and specific beats grand and vague.',
        icon: 'feather',
        colorTag: 'vermilion',
        timeOfDay: 'evening',
        estimatedMinutes: 5
      }
    ]
  },
  {
    id: 'custom',
    name: 'Start from scratch',
    eyebrow: 'A blank page',
    description: 'Begin with an empty list and add only what belongs in your day.',
    rituals: []
  }
]

export function getPack(id: PackId): StarterPack | undefined {
  return STARTER_PACKS.find((pack) => pack.id === id)
}

export function seedPackRituals(
  packIds: PackId[],
  now: Date = new Date(),
  startOrder = 0
): Ritual[] {
  const iso = now.toISOString()
  const selected = STARTER_PACKS.filter(
    (pack) => pack.id !== 'custom' && packIds.includes(pack.id)
  )
  const seen = new Set<string>()
  const rituals: Ritual[] = []
  let order = startOrder
  for (const pack of selected) {
    for (const starter of pack.rituals) {
      const key = starter.title.trim().toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      rituals.push({
        id: newId(),
        title: starter.title,
        note: starter.note,
        icon: starter.icon,
        colorTag: starter.colorTag,
        timeOfDay: starter.timeOfDay,
        reminderTime: starter.reminderTime ?? null,
        repeatDays: [...ALL_DAYS],
        estimatedMinutes: starter.estimatedMinutes ?? null,
        order,
        createdAt: iso,
        archivedAt: null,
        deletedAt: null
      })
      order += 1
    }
  }
  return rituals
}

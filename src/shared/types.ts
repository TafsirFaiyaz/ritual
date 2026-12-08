export const SCHEMA_VERSION = 4 as const

export const TIME_OF_DAY = ['morning', 'afternoon', 'evening', 'anytime'] as const
export type TimeOfDay = (typeof TIME_OF_DAY)[number]

export const THEMES = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof THEMES)[number]

export const ACCENTS = ['vermilion', 'forest', 'ink'] as const
export type AccentChoice = (typeof ACCENTS)[number]

export const COLOR_TAGS = ['vermilion', 'forest', 'gold', 'ink', 'muted'] as const
export type ColorTag = (typeof COLOR_TAGS)[number]

export const PACK_IDS = ['morning', 'deep-work', 'wind-down', 'custom'] as const
export type PackId = (typeof PACK_IDS)[number]

export const LIBRARY_KINDS = ['link', 'note'] as const
export type LibraryKind = (typeof LIBRARY_KINDS)[number]

export const JOURNAL_MOODS = ['bright', 'steady', 'heavy', 'grateful'] as const
export type JournalMood = (typeof JOURNAL_MOODS)[number]

export const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const
export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
] as const

export const ALL_DAYS: number[] = [0, 1, 2, 3, 4, 5, 6]
export const WEEKDAYS: number[] = [1, 2, 3, 4, 5]
export const WEEKENDS: number[] = [0, 6]

export interface Ritual {
  id: string
  title: string
  note: string
  icon: string
  colorTag: ColorTag
  timeOfDay: TimeOfDay
  /** HH:mm in local time, or null for no per-ritual reminder. */
  reminderTime: string | null
  /** 0 = Sunday … 6 = Saturday. */
  repeatDays: number[]
  estimatedMinutes: number | null
  order: number
  createdAt: string
  archivedAt: string | null
  /** Tombstone used by delete so historical statistics survive. */
  deletedAt?: string | null
}

export interface CompletionRecord {
  dateKey: string
  ritualId: string
  completedAt: string | null
  skipped: boolean
  snoozedUntil: string | null
}

export interface QuietHours {
  enabled: boolean
  start: string
  end: string
}

export interface LibraryItem {
  id: string
  kind: LibraryKind
  title: string
  url: string | null
  note: string
  /** A compressed data URL so exports and backups stay self-contained. */
  image: string | null
  pinned: boolean
  createdAt: string
  updatedAt: string
}

export interface JournalEntry {
  id: string
  /** Local YYYY-MM-DD. One entry per day. */
  dateKey: string
  title: string
  body: string
  mood: JournalMood | null
  createdAt: string
  updatedAt: string
}

export interface StashItem {
  id: string
  name: string
  location: string
  container: string
  note: string
  image: string | null
  /** When the item was last confirmed to be in its place. */
  lastSeenAt: string
  borrowedBy: string | null
  borrowedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Alarm {
  id: string
  label: string
  /** HH:mm in local time. */
  time: string
  /** The local date for a one-off alarm. Null when repeatDays is set. */
  dateKey: string | null
  /** 0 = Sunday … 6 = Saturday. Empty means a one-off alarm. */
  repeatDays: number[]
  enabled: boolean
  /** A temporary re-ring created by snoozing the alarm. */
  snoozedUntil: string | null
  /** The occurrence that last rang, so an alarm never rings twice. */
  lastFiredAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Settings {
  theme: ThemePreference
  accent: AccentChoice
  dailyDigestTime: string
  notificationsEnabled: boolean
  quietHours: QuietHours
  launchAtLogin: boolean
  minimizeToTray: boolean
  closeToTray: boolean
  reduceMotion: boolean
  sound: boolean
  onboardingComplete: boolean
  remindersPaused: boolean
  schemaVersion: number
}

export interface AppData {
  schemaVersion: number
  createdAt: string
  updatedAt: string
  rituals: Ritual[]
  completions: CompletionRecord[]
  library: LibraryItem[]
  journal: JournalEntry[]
  stash: StashItem[]
  alarms: Alarm[]
  settings: Settings
}

export interface AppSnapshot extends AppData {
  appVersion: string
  dataDir: string
  platform: string
  isPackaged: boolean
  isSmokeTest: boolean
  today: string
}

export interface RitualInput {
  title: string
  note?: string
  icon?: string
  colorTag?: ColorTag
  timeOfDay?: TimeOfDay
  reminderTime?: string | null
  repeatDays?: number[]
  estimatedMinutes?: number | null
  order?: number
}

export interface RitualPatch {
  title?: string
  note?: string
  icon?: string
  colorTag?: ColorTag
  timeOfDay?: TimeOfDay
  reminderTime?: string | null
  repeatDays?: number[]
  estimatedMinutes?: number | null
}

export interface SettingsPatch {
  theme?: ThemePreference
  accent?: AccentChoice
  dailyDigestTime?: string
  notificationsEnabled?: boolean
  quietHours?: Partial<QuietHours>
  launchAtLogin?: boolean
  minimizeToTray?: boolean
  closeToTray?: boolean
  reduceMotion?: boolean
  sound?: boolean
  onboardingComplete?: boolean
  remindersPaused?: boolean
}

export interface LibraryItemInput {
  kind: LibraryKind
  title: string
  url?: string | null
  note?: string
  image?: string | null
  pinned?: boolean
}

export interface LibraryItemPatch {
  kind?: LibraryKind
  title?: string
  url?: string | null
  note?: string
  image?: string | null
  pinned?: boolean
}

export interface JournalInput {
  dateKey: string
  title?: string
  body?: string
  mood?: JournalMood | null
}

export interface StashItemInput {
  name: string
  location: string
  container?: string
  note?: string
  image?: string | null
  borrowedBy?: string | null
}

export interface StashItemPatch {
  name?: string
  location?: string
  container?: string
  note?: string
  image?: string | null
  borrowedBy?: string | null
}

export type SnoozeOption = '10m' | '1h' | 'tomorrow'
export type AlarmSnoozeOption = '5m' | '10m' | '20m'

export interface AlarmInput {
  label?: string
  time: string
  repeatDays?: number[]
  /** Ignored when repeatDays is set. */
  dateKey?: string | null
  enabled?: boolean
}

export interface AlarmPatch {
  label?: string
  time?: string
  repeatDays?: number[]
  dateKey?: string | null
  enabled?: boolean
}

export interface OnboardingInput {
  packs: PackId[]
  dailyDigestTime: string
  theme: ThemePreference
  accent: AccentChoice
}

export interface RitualView extends Ritual {
  completed: boolean
  skipped: boolean
  completion: CompletionRecord | null
  streak: number
}

export interface RitualSection {
  key: TimeOfDay
  label: string
  rituals: RitualView[]
  completed: number
  total: number
}

export interface DayView {
  dateKey: string
  sections: RitualSection[]
  total: number
  completed: number
  skipped: number
  remaining: number
  ratio: number
}

export interface DayStat {
  dateKey: string
  scheduled: number
  completed: number
  skipped: number
  pending: number
  ratio: number
  perfect: boolean
}

export interface HistoryStats {
  currentStreak: number
  longestStreak: number
  perfectDays: number
  completionRate: number
  completedTotal: number
  scheduledTotal: number
  daysTracked: number
}

export interface ReminderCandidate {
  key: string
  kind: 'ritual' | 'digest' | 'snooze' | 'alarm'
  at: Date
  ritualId: string | null
  /** Set for alarms only. */
  alarmId?: string | null
  dateKey: string
  title: string
  body: string
}

export const JOURNAL_MOOD_LABELS: Record<JournalMood, string> = {
  bright: 'Bright',
  steady: 'Steady',
  heavy: 'Heavy',
  grateful: 'Grateful'
}

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime'
}

export const TIME_OF_DAY_ORDER: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime']

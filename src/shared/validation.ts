import type {
  AccentChoice,
  Alarm,
  AppData,
  ColorTag,
  CompletionRecord,
  JournalEntry,
  JournalMood,
  LibraryItem,
  LibraryKind,
  QuietHours,
  Ritual,
  Settings,
  StashItem,
  ThemePreference,
  TimeOfDay
} from './types'
import {
  ACCENTS,
  ALL_DAYS,
  COLOR_TAGS,
  JOURNAL_MOODS,
  LIBRARY_KINDS,
  SCHEMA_VERSION,
  THEMES,
  TIME_OF_DAY
} from './types'
import { DEFAULT_SETTINGS } from './defaults'
import { isValidDateKey, isValidTimeOfDay, toDateKey } from './date'
import { normalizeHttpUrl } from './library'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidIso(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length === 0) return false
  const time = Date.parse(value)
  return Number.isFinite(time)
}

function asString(value: unknown, path: string, fallback?: string): string {
  if (value === undefined && fallback !== undefined) return fallback
  if (typeof value !== 'string') throw new ValidationError(`${path} must be a string.`)
  return value
}

function asBoolean(value: unknown, path: string, fallback: boolean): boolean {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw new ValidationError(`${path} must be true or false.`)
  return value
}

function asNumberOrNull(value: unknown, path: string): number | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(`${path} must be a number or null.`)
  }
  return value
}

function asEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
  fallback: T
): T {
  if (value === undefined) return fallback
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new ValidationError(`${path} must be one of: ${allowed.join(', ')}.`)
  }
  return value as T
}

function normalizeTime(value: unknown, path: string, fallback: string): string {
  if (value === undefined) return fallback
  if (!isValidTimeOfDay(value)) {
    throw new ValidationError(`${path} must be a 24-hour time such as 08:30.`)
  }
  return value
}

function normalizeQuietHours(value: unknown): QuietHours {
  if (value === undefined) return { ...DEFAULT_SETTINGS.quietHours }
  if (!isRecord(value)) throw new ValidationError('settings.quietHours must be an object.')
  return {
    enabled: asBoolean(value.enabled, 'settings.quietHours.enabled', false),
    start: normalizeTime(value.start, 'settings.quietHours.start', '22:00'),
    end: normalizeTime(value.end, 'settings.quietHours.end', '07:00')
  }
}

export function normalizeSettings(value: unknown): Settings {
  if (value === undefined) return { ...DEFAULT_SETTINGS, quietHours: { ...DEFAULT_SETTINGS.quietHours } }
  if (!isRecord(value)) throw new ValidationError('settings must be an object.')
  return {
    theme: asEnum<ThemePreference>(value.theme, THEMES, 'settings.theme', 'system'),
    accent: asEnum<AccentChoice>(value.accent, ACCENTS, 'settings.accent', 'vermilion'),
    dailyDigestTime: normalizeTime(value.dailyDigestTime, 'settings.dailyDigestTime', '08:00'),
    notificationsEnabled: asBoolean(
      value.notificationsEnabled,
      'settings.notificationsEnabled',
      true
    ),
    quietHours: normalizeQuietHours(value.quietHours),
    launchAtLogin: asBoolean(value.launchAtLogin, 'settings.launchAtLogin', false),
    minimizeToTray: asBoolean(value.minimizeToTray, 'settings.minimizeToTray', true),
    closeToTray: asBoolean(value.closeToTray, 'settings.closeToTray', true),
    reduceMotion: asBoolean(value.reduceMotion, 'settings.reduceMotion', false),
    sound: asBoolean(value.sound, 'settings.sound', true),
    onboardingComplete: asBoolean(
      value.onboardingComplete,
      'settings.onboardingComplete',
      false
    ),
    remindersPaused: asBoolean(value.remindersPaused, 'settings.remindersPaused', false),
    schemaVersion: SCHEMA_VERSION
  }
}

function normalizeRepeatDays(value: unknown, path: string, legacy: boolean): number[] {
  if (value === undefined) return legacy ? [...ALL_DAYS] : [...ALL_DAYS]
  if (!Array.isArray(value)) throw new ValidationError(`${path} must be an array of weekdays.`)
  const unique = new Set<number>()
  for (const day of value) {
    if (typeof day !== 'number' || !Number.isInteger(day) || day < 0 || day > 6) {
      throw new ValidationError(`${path} must contain weekdays from 0 (Sunday) to 6 (Saturday).`)
    }
    unique.add(day)
  }
  if (unique.size === 0) throw new ValidationError(`${path} must include at least one day.`)
  return [...unique].sort((a, b) => a - b)
}

/** Alarms use an empty day list to mean “once”, so unlike rituals it is allowed. */
function normalizeAlarmDays(value: unknown, path: string): number[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new ValidationError(`${path} must be an array of weekdays.`)
  const unique = new Set<number>()
  for (const day of value) {
    if (typeof day !== 'number' || !Number.isInteger(day) || day < 0 || day > 6) {
      throw new ValidationError(`${path} must contain weekdays from 0 (Sunday) to 6 (Saturday).`)
    }
    unique.add(day)
  }
  return [...unique].sort((a, b) => a - b)
}

function normalizeRitual(value: unknown, index: number, legacy: boolean, nowIso: string): Ritual {
  if (!isRecord(value)) throw new ValidationError(`rituals[${index}] must be an object.`)
  const path = `rituals[${index}]`
  const id = asString(value.id, `${path}.id`).trim()
  if (!id) throw new ValidationError(`${path}.id cannot be empty.`)
  const title = asString(value.title, `${path}.title`).trim()
  if (!title) throw new ValidationError(`${path}.title cannot be empty.`)
  if (title.length > 180) throw new ValidationError(`${path}.title is too long (180 characters max).`)
  const note = asString(value.note, `${path}.note`, '')
  if (note.length > 2000) throw new ValidationError(`${path}.note is too long (2000 characters max).`)
  const reminderTime =
    value.reminderTime === null || value.reminderTime === undefined
      ? null
      : isValidTimeOfDay(value.reminderTime)
        ? value.reminderTime
        : (() => {
            throw new ValidationError(`${path}.reminderTime must be a time such as 07:30 or null.`)
          })()
  const estimated = asNumberOrNull(value.estimatedMinutes, `${path}.estimatedMinutes`)
  if (estimated !== null && (!Number.isInteger(estimated) || estimated < 0 || estimated > 1440)) {
    throw new ValidationError(`${path}.estimatedMinutes must be between 0 and 1440.`)
  }
  const orderValue = value.order
  const order =
    orderValue === undefined
      ? index
      : typeof orderValue === 'number' && Number.isFinite(orderValue)
        ? orderValue
        : (() => {
            throw new ValidationError(`${path}.order must be a number.`)
          })()
  const createdAt = isValidIso(value.createdAt)
    ? new Date(value.createdAt as string).toISOString()
    : legacy
      ? nowIso
      : (() => {
          throw new ValidationError(`${path}.createdAt must be a valid date.`)
        })()
  const archivedAt =
    value.archivedAt === null || value.archivedAt === undefined
      ? null
      : isValidIso(value.archivedAt)
        ? new Date(value.archivedAt as string).toISOString()
        : (() => {
            throw new ValidationError(`${path}.archivedAt must be a valid date or null.`)
          })()
  const deletedAt =
    value.deletedAt === null || value.deletedAt === undefined
      ? null
      : isValidIso(value.deletedAt)
        ? new Date(value.deletedAt as string).toISOString()
        : (() => {
            throw new ValidationError(`${path}.deletedAt must be a valid date or null.`)
          })()

  return {
    id,
    title,
    note,
    icon: asString(value.icon, `${path}.icon`, 'sparkles'),
    colorTag: asEnum<ColorTag>(value.colorTag, COLOR_TAGS, `${path}.colorTag`, 'vermilion'),
    timeOfDay: asEnum<TimeOfDay>(value.timeOfDay, TIME_OF_DAY, `${path}.timeOfDay`, 'anytime'),
    reminderTime,
    repeatDays: normalizeRepeatDays(value.repeatDays, `${path}.repeatDays`, legacy),
    estimatedMinutes: estimated,
    order,
    createdAt,
    archivedAt,
    deletedAt
  }
}

function normalizeCompletion(value: unknown, index: number): CompletionRecord {
  if (!isRecord(value)) throw new ValidationError(`completions[${index}] must be an object.`)
  const path = `completions[${index}]`
  if (!isValidDateKey(value.dateKey)) {
    throw new ValidationError(`${path}.dateKey must be a local YYYY-MM-DD date.`)
  }
  const ritualId = asString(value.ritualId, `${path}.ritualId`).trim()
  if (!ritualId) throw new ValidationError(`${path}.ritualId cannot be empty.`)
  const completedAt =
    value.completedAt === null || value.completedAt === undefined
      ? null
      : isValidIso(value.completedAt)
        ? new Date(value.completedAt as string).toISOString()
        : (() => {
            throw new ValidationError(`${path}.completedAt must be a valid date or null.`)
          })()
  const snoozedUntil =
    value.snoozedUntil === null || value.snoozedUntil === undefined
      ? null
      : isValidIso(value.snoozedUntil)
        ? new Date(value.snoozedUntil as string).toISOString()
        : (() => {
            throw new ValidationError(`${path}.snoozedUntil must be a valid date or null.`)
          })()
  const skipped = asBoolean(value.skipped, `${path}.skipped`, false)
  return {
    dateKey: value.dateKey,
    ritualId,
    completedAt,
    skipped: completedAt ? false : skipped,
    snoozedUntil
  }
}

const MAX_IMAGE_DATA_URL = 4_500_000

function normalizeImage(value: unknown, path: string): string | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') {
    throw new ValidationError(`${path} must be an image data URL or null.`)
  }
  if (value.length > MAX_IMAGE_DATA_URL) {
    throw new ValidationError(`${path} is too large. Choose a picture under 3 MB.`)
  }
  if (!/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value)) {
    throw new ValidationError(`${path} must be a PNG, JPEG, WebP or GIF data URL.`)
  }
  return value
}

function normalizeLibraryItem(value: unknown, index: number, nowIso: string): LibraryItem {
  if (!isRecord(value)) throw new ValidationError(`library[${index}] must be an object.`)
  const path = `library[${index}]`
  const id = asString(value.id, `${path}.id`).trim()
  if (!id) throw new ValidationError(`${path}.id cannot be empty.`)
  const kind = asEnum<LibraryKind>(value.kind, LIBRARY_KINDS, `${path}.kind`, 'note')
  const title = asString(value.title, `${path}.title`).trim()
  if (!title) throw new ValidationError(`${path}.title cannot be empty.`)
  if (title.length > 200) {
    throw new ValidationError(`${path}.title is too long (200 characters max).`)
  }
  const note = asString(value.note, `${path}.note`, '')
  if (note.length > 8000) {
    throw new ValidationError(`${path}.note is too long (8000 characters max).`)
  }
  let url: string | null = null
  if (value.url !== null && value.url !== undefined) {
    if (typeof value.url !== 'string') {
      throw new ValidationError(`${path}.url must be a link or null.`)
    }
    url = normalizeHttpUrl(value.url)
    if (!url) throw new ValidationError(`${path}.url must be a valid http or https link.`)
  }
  if (kind === 'link' && !url) {
    throw new ValidationError(`${path}.url is required for a link.`)
  }
  if (kind === 'note') url = null
  const createdAt = isValidIso(value.createdAt)
    ? new Date(value.createdAt as string).toISOString()
    : nowIso
  const updatedAt = isValidIso(value.updatedAt)
    ? new Date(value.updatedAt as string).toISOString()
    : createdAt
  return {
    id,
    kind,
    title,
    url,
    note,
    image: normalizeImage(value.image, `${path}.image`),
    pinned: asBoolean(value.pinned, `${path}.pinned`, false),
    createdAt,
    updatedAt
  }
}

function normalizeJournalEntry(value: unknown, index: number, nowIso: string): JournalEntry {
  if (!isRecord(value)) throw new ValidationError(`journal[${index}] must be an object.`)
  const path = `journal[${index}]`
  const id = asString(value.id, `${path}.id`).trim()
  if (!id) throw new ValidationError(`${path}.id cannot be empty.`)
  if (!isValidDateKey(value.dateKey)) {
    throw new ValidationError(`${path}.dateKey must be a local YYYY-MM-DD date.`)
  }
  const title = asString(value.title, `${path}.title`, '').trim()
  if (title.length > 200) {
    throw new ValidationError(`${path}.title is too long (200 characters max).`)
  }
  const body = asString(value.body, `${path}.body`, '').trim()
  if (body.length > 50_000) {
    throw new ValidationError(`${path}.body is too long (50,000 characters max).`)
  }
  if (!title && !body) throw new ValidationError(`${path} cannot be empty.`)
  const mood =
    value.mood === null || value.mood === undefined
      ? null
      : asEnum<JournalMood>(value.mood, JOURNAL_MOODS, `${path}.mood`, 'steady')
  const createdAt = isValidIso(value.createdAt)
    ? new Date(value.createdAt as string).toISOString()
    : nowIso
  const updatedAt = isValidIso(value.updatedAt)
    ? new Date(value.updatedAt as string).toISOString()
    : createdAt
  return {
    id,
    dateKey: value.dateKey,
    title,
    body,
    mood,
    createdAt,
    updatedAt
  }
}

function normalizeStashItem(value: unknown, index: number, nowIso: string): StashItem {
  if (!isRecord(value)) throw new ValidationError(`stash[${index}] must be an object.`)
  const path = `stash[${index}]`
  const id = asString(value.id, `${path}.id`).trim()
  if (!id) throw new ValidationError(`${path}.id cannot be empty.`)
  const name = asString(value.name, `${path}.name`).trim()
  if (!name) throw new ValidationError(`${path}.name cannot be empty.`)
  if (name.length > 160) {
    throw new ValidationError(`${path}.name is too long (160 characters max).`)
  }
  const location = asString(value.location, `${path}.location`).trim()
  if (!location) throw new ValidationError(`${path}.location cannot be empty.`)
  if (location.length > 120) {
    throw new ValidationError(`${path}.location is too long (120 characters max).`)
  }
  const container = asString(value.container, `${path}.container`, '').trim()
  if (container.length > 120) {
    throw new ValidationError(`${path}.container is too long (120 characters max).`)
  }
  const note = asString(value.note, `${path}.note`, '').trim()
  if (note.length > 4000) {
    throw new ValidationError(`${path}.note is too long (4000 characters max).`)
  }
  let borrowedBy: string | null = null
  if (value.borrowedBy !== null && value.borrowedBy !== undefined) {
    if (typeof value.borrowedBy !== 'string') {
      throw new ValidationError(`${path}.borrowedBy must be a name or null.`)
    }
    borrowedBy = value.borrowedBy.trim() || null
    if (borrowedBy && borrowedBy.length > 120) {
      throw new ValidationError(`${path}.borrowedBy is too long (120 characters max).`)
    }
  }
  const lastSeenAt = isValidIso(value.lastSeenAt)
    ? new Date(value.lastSeenAt as string).toISOString()
    : nowIso
  let borrowedAt: string | null = null
  if (borrowedBy) {
    borrowedAt = isValidIso(value.borrowedAt)
      ? new Date(value.borrowedAt as string).toISOString()
      : lastSeenAt
  }
  const createdAt = isValidIso(value.createdAt)
    ? new Date(value.createdAt as string).toISOString()
    : nowIso
  const updatedAt = isValidIso(value.updatedAt)
    ? new Date(value.updatedAt as string).toISOString()
    : createdAt
  return {
    id,
    name,
    location,
    container,
    note,
    image: normalizeImage(value.image, `${path}.image`),
    lastSeenAt,
    borrowedBy,
    borrowedAt,
    createdAt,
    updatedAt
  }
}

function normalizeAlarm(value: unknown, index: number, nowIso: string): Alarm {
  if (!isRecord(value)) throw new ValidationError(`alarms[${index}] must be an object.`)
  const path = `alarms[${index}]`
  const id = asString(value.id, `${path}.id`).trim()
  if (!id) throw new ValidationError(`${path}.id cannot be empty.`)
  const label = asString(value.label, `${path}.label`, '').trim()
  if (label.length > 120) {
    throw new ValidationError(`${path}.label is too long (120 characters max).`)
  }
  const time = normalizeTime(value.time, `${path}.time`, '07:00')
  const repeatDays = normalizeAlarmDays(value.repeatDays, `${path}.repeatDays`)
  let dateKey: string | null = null
  if (repeatDays.length === 0) {
    if (value.dateKey === null || value.dateKey === undefined) {
      dateKey = toDateKey(new Date(nowIso))
    } else if (isValidDateKey(value.dateKey)) {
      dateKey = value.dateKey
    } else {
      throw new ValidationError(`${path}.dateKey must be a local YYYY-MM-DD date.`)
    }
  }
  const snoozedUntil =
    value.snoozedUntil === null || value.snoozedUntil === undefined
      ? null
      : isValidIso(value.snoozedUntil)
        ? new Date(value.snoozedUntil as string).toISOString()
        : (() => {
            throw new ValidationError(`${path}.snoozedUntil must be a valid date or null.`)
          })()
  const lastFiredAt =
    value.lastFiredAt === null || value.lastFiredAt === undefined
      ? null
      : isValidIso(value.lastFiredAt)
        ? new Date(value.lastFiredAt as string).toISOString()
        : (() => {
            throw new ValidationError(`${path}.lastFiredAt must be a valid date or null.`)
          })()
  const createdAt = isValidIso(value.createdAt)
    ? new Date(value.createdAt as string).toISOString()
    : nowIso
  const updatedAt = isValidIso(value.updatedAt)
    ? new Date(value.updatedAt as string).toISOString()
    : createdAt
  return {
    id,
    label,
    time,
    dateKey,
    repeatDays,
    enabled: asBoolean(value.enabled, `${path}.enabled`, true),
    snoozedUntil,
    lastFiredAt,
    createdAt,
    updatedAt
  }
}

export interface ValidationOptions {
  now?: Date
}

export interface ValidationResult {
  data: AppData
  migrated: boolean
  fromVersion: number
}

export function validateAndMigrateAppData(raw: unknown, options: ValidationOptions = {}): ValidationResult {
  if (!isRecord(raw)) throw new ValidationError('Ritual data must be a JSON object.')
  if (raw.app !== undefined && raw.app !== 'Ritual') {
    throw new ValidationError('This file was not exported by Ritual.')
  }

  const settingsSource = isRecord(raw.settings) ? raw.settings : {}
  const claimedVersion =
    typeof raw.schemaVersion === 'number'
      ? raw.schemaVersion
      : typeof settingsSource.schemaVersion === 'number'
        ? settingsSource.schemaVersion
        : 0

  if (!Number.isFinite(claimedVersion) || claimedVersion < 0) {
    throw new ValidationError('The schema version is not valid.')
  }
  if (claimedVersion > SCHEMA_VERSION) {
    throw new ValidationError(
      `This backup was made by a newer version of Ritual (schema ${claimedVersion}). Update the app before importing it.`
    )
  }

  const now = options.now ?? new Date()
  const nowIso = now.toISOString()
  const legacy = claimedVersion < SCHEMA_VERSION

  if (!Array.isArray(raw.rituals)) throw new ValidationError('rituals must be an array.')
  if (!Array.isArray(raw.completions)) throw new ValidationError('completions must be an array.')

  const rituals = raw.rituals.map((ritual, index) =>
    normalizeRitual(ritual, index, legacy, nowIso)
  )
  const ids = new Set<string>()
  for (const ritual of rituals) {
    if (ids.has(ritual.id)) {
      throw new ValidationError(`Two rituals share the same id (${ritual.id}).`)
    }
    ids.add(ritual.id)
  }

  const completions = raw.completions.map((record, index) => normalizeCompletion(record, index))
  const seen = new Set<string>()
  for (const record of completions) {
    const key = `${record.dateKey}::${record.ritualId}`
    if (seen.has(key)) {
      throw new ValidationError(
        `There are duplicate check-ins for ${record.ritualId} on ${record.dateKey}.`
      )
    }
    seen.add(key)
  }

  const librarySource = raw.library === undefined ? [] : raw.library
  if (!Array.isArray(librarySource)) throw new ValidationError('library must be an array.')
  const library = librarySource.map((item, index) =>
    normalizeLibraryItem(item, index, nowIso)
  )
  const libraryIds = new Set<string>()
  for (const item of library) {
    if (libraryIds.has(item.id)) {
      throw new ValidationError(`Two library items share the same id (${item.id}).`)
    }
    libraryIds.add(item.id)
  }

  const journalSource = raw.journal === undefined ? [] : raw.journal
  if (!Array.isArray(journalSource)) throw new ValidationError('journal must be an array.')
  const journal = journalSource.map((entry, index) =>
    normalizeJournalEntry(entry, index, nowIso)
  )
  const journalDates = new Set<string>()
  for (const entry of journal) {
    if (journalDates.has(entry.dateKey)) {
      throw new ValidationError(`There are two journal entries for ${entry.dateKey}.`)
    }
    journalDates.add(entry.dateKey)
  }

  const stashSource = raw.stash === undefined ? [] : raw.stash
  if (!Array.isArray(stashSource)) throw new ValidationError('stash must be an array.')
  const stash = stashSource.map((item, index) => normalizeStashItem(item, index, nowIso))
  const stashIds = new Set<string>()
  for (const item of stash) {
    if (stashIds.has(item.id)) {
      throw new ValidationError(`Two stash items share the same id (${item.id}).`)
    }
    stashIds.add(item.id)
  }

  const alarmsSource = raw.alarms === undefined ? [] : raw.alarms
  if (!Array.isArray(alarmsSource)) throw new ValidationError('alarms must be an array.')
  const alarms = alarmsSource.map((alarm, index) => normalizeAlarm(alarm, index, nowIso))
  const alarmIds = new Set<string>()
  for (const alarm of alarms) {
    if (alarmIds.has(alarm.id)) {
      throw new ValidationError(`Two alarms share the same id (${alarm.id}).`)
    }
    alarmIds.add(alarm.id)
  }

  const settings = normalizeSettings(raw.settings)
  const createdAt = isValidIso(raw.createdAt)
    ? new Date(raw.createdAt as string).toISOString()
    : legacy
      ? nowIso
      : nowIso
  const updatedAt = isValidIso(raw.updatedAt)
    ? new Date(raw.updatedAt as string).toISOString()
    : nowIso

  return {
    data: {
      schemaVersion: SCHEMA_VERSION,
      createdAt,
      updatedAt,
      rituals,
      completions,
      library,
      journal,
      stash,
      alarms,
      settings: { ...settings, schemaVersion: SCHEMA_VERSION }
    },
    migrated: legacy,
    fromVersion: claimedVersion
  }
}

export function parseImportedJson(text: string): AppData {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new ValidationError('This file is not valid JSON.')
  }
  return validateAndMigrateAppData(raw).data
}

export interface ExportEnvelope {
  app: 'Ritual'
  exportedAt: string
  schemaVersion: number
  rituals: Ritual[]
  completions: CompletionRecord[]
  library: LibraryItem[]
  journal: JournalEntry[]
  stash: StashItem[]
  alarms: Alarm[]
  settings: Settings
  createdAt: string
  updatedAt: string
}

export function serializeExport(data: AppData, now: Date = new Date()): string {
  const envelope: ExportEnvelope = {
    app: 'Ritual',
    exportedAt: now.toISOString(),
    schemaVersion: SCHEMA_VERSION,
    rituals: data.rituals,
    completions: data.completions,
    library: data.library,
    journal: data.journal,
    stash: data.stash,
    alarms: data.alarms,
    settings: { ...data.settings, schemaVersion: SCHEMA_VERSION },
    createdAt: data.createdAt,
    updatedAt: data.updatedAt
  }
  return `${JSON.stringify(envelope, null, 2)}\n`
}

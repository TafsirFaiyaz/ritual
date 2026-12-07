import type {
  AccentChoice,
  AppData,
  ColorTag,
  CompletionRecord,
  QuietHours,
  Ritual,
  Settings,
  ThemePreference,
  TimeOfDay
} from './types'
import {
  ACCENTS,
  ALL_DAYS,
  COLOR_TAGS,
  SCHEMA_VERSION,
  THEMES,
  TIME_OF_DAY
} from './types'
import { DEFAULT_SETTINGS } from './defaults'
import { isValidDateKey, isValidTimeOfDay } from './date'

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
    settings: { ...data.settings, schemaVersion: SCHEMA_VERSION },
    createdAt: data.createdAt,
    updatedAt: data.updatedAt
  }
  return `${JSON.stringify(envelope, null, 2)}\n`
}

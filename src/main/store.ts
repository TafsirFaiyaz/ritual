import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
  writeSync
} from 'node:fs'
import { join } from 'node:path'
import type {
  AppData,
  AppSnapshot,
  CompletionRecord,
  OnboardingInput,
  Ritual,
  RitualInput,
  RitualPatch,
  SettingsPatch,
  SnoozeOption
} from '@shared/types'
import {
  ALL_DAYS,
  COLOR_TAGS,
  SCHEMA_VERSION,
  THEMES,
  TIME_OF_DAY
} from '@shared/types'
import { createDefaultData, newId } from '@shared/defaults'
import { isValidDateKey, isValidTimeOfDay, todayKey } from '@shared/date'
import { seedPackRituals } from '@shared/packs'
import { snoozeUntil } from '@shared/reminders'
import {
  ValidationError,
  normalizeSettings,
  parseImportedJson,
  serializeExport,
  validateAndMigrateAppData
} from '@shared/validation'

interface SnapshotMeta {
  appVersion: string
  platform: string
  isPackaged: boolean
  isSmokeTest: boolean
}

const STORAGE_FILE = 'data.json'
const BACKUP_FILE = 'data.json.bak'

export class RitualStore {
  private dataValue: AppData | null = null

  constructor(private readonly directory: string) {}

  get dataDir(): string {
    return this.directory
  }

  get data(): AppData {
    if (!this.dataValue) throw new Error('Ritual data has not been loaded yet.')
    return this.dataValue
  }

  private get primaryPath(): string {
    return join(this.directory, STORAGE_FILE)
  }

  private get backupPath(): string {
    return join(this.directory, BACKUP_FILE)
  }

  load(now: Date = new Date()): AppData {
    mkdirSync(this.directory, { recursive: true })

    if (existsSync(this.primaryPath)) {
      try {
        const raw = JSON.parse(readFileSync(this.primaryPath, 'utf8')) as unknown
        const result = validateAndMigrateAppData(raw, { now })
        this.dataValue = result.data
        if (result.migrated) {
          this.backupCurrent(`pre-migration-v${result.fromVersion}`)
          this.save()
        }
        return this.dataValue
      } catch (error) {
        console.error('[store] Primary data file could not be read:', error)
      }
    }

    if (existsSync(this.backupPath)) {
      try {
        const raw = JSON.parse(readFileSync(this.backupPath, 'utf8')) as unknown
        const result = validateAndMigrateAppData(raw, { now })
        this.dataValue = result.data
        this.writeAtomic(JSON.stringify(this.dataValue, null, 2))
        console.warn('[store] Restored data from the .bak backup.')
        return this.dataValue
      } catch (error) {
        console.error('[store] Backup data file could not be read:', error)
      }
    }

    this.quarantineCorruptFiles()
    this.dataValue = createDefaultData(now)
    this.save()
    return this.dataValue
  }

  getSnapshot(meta: SnapshotMeta, now: Date = new Date()): AppSnapshot {
    return {
      ...structuredClone(this.data),
      appVersion: meta.appVersion,
      dataDir: this.directory,
      platform: meta.platform,
      isPackaged: meta.isPackaged,
      isSmokeTest: meta.isSmokeTest,
      today: todayKey(now)
    }
  }

  replaceData(next: AppData, now: Date = new Date()): AppData {
    this.dataValue = validateAndMigrateAppData(next, { now }).data
    this.dataValue.updatedAt = now.toISOString()
    this.save()
    return this.data
  }

  setDemoData(data: AppData, now: Date = new Date()): void {
    this.dataValue = validateAndMigrateAppData(data, { now }).data
    this.dataValue.updatedAt = now.toISOString()
    this.save()
  }

  createRitual(input: RitualInput, now: Date = new Date()): AppData {
    return this.mutate((data) => {
      const title = String(input.title ?? '').trim()
      if (!title) throw new ValidationError('Give this ritual a name first.')
      const order =
        typeof input.order === 'number' && Number.isFinite(input.order)
          ? input.order
          : Math.max(-1, ...data.rituals.filter((ritual) => !ritual.deletedAt).map((ritual) => ritual.order)) + 1
      const ritual: Ritual = {
        id: newId(),
        title,
        note: String(input.note ?? '').trim(),
        icon: String(input.icon ?? 'sparkles'),
        colorTag: COLOR_TAGS.includes(input.colorTag ?? 'vermilion')
          ? (input.colorTag ?? 'vermilion')
          : 'vermilion',
        timeOfDay: TIME_OF_DAY.includes(input.timeOfDay ?? 'anytime')
          ? (input.timeOfDay ?? 'anytime')
          : 'anytime',
        reminderTime:
          input.reminderTime && isValidTimeOfDay(input.reminderTime) ? input.reminderTime : null,
        repeatDays:
          Array.isArray(input.repeatDays) && input.repeatDays.length > 0
            ? [...new Set(input.repeatDays)].sort((a, b) => a - b)
            : [...ALL_DAYS],
        estimatedMinutes:
          typeof input.estimatedMinutes === 'number' && Number.isFinite(input.estimatedMinutes)
            ? Math.round(input.estimatedMinutes)
            : null,
        order,
        createdAt: now.toISOString(),
        archivedAt: null,
        deletedAt: null
      }
      data.rituals.push(ritual)
    }, now)
  }

  updateRitual(id: string, patch: RitualPatch, now: Date = new Date()): AppData {
    return this.mutate((data) => {
      const ritual = data.rituals.find((item) => item.id === id && !item.deletedAt)
      if (!ritual) throw new ValidationError('That ritual could not be found.')
      if (patch.title !== undefined) {
        const title = String(patch.title).trim()
        if (!title) throw new ValidationError('A ritual needs a name.')
        ritual.title = title
      }
      if (patch.note !== undefined) ritual.note = String(patch.note).trim()
      if (patch.icon !== undefined) ritual.icon = String(patch.icon)
      if (patch.colorTag !== undefined) {
        if (!COLOR_TAGS.includes(patch.colorTag)) throw new ValidationError('Unknown colour tag.')
        ritual.colorTag = patch.colorTag
      }
      if (patch.timeOfDay !== undefined) {
        if (!TIME_OF_DAY.includes(patch.timeOfDay)) throw new ValidationError('Unknown time of day.')
        ritual.timeOfDay = patch.timeOfDay
      }
      if (patch.reminderTime !== undefined) {
        if (patch.reminderTime !== null && !isValidTimeOfDay(patch.reminderTime)) {
          throw new ValidationError('Reminder time must be a valid 24-hour time.')
        }
        ritual.reminderTime = patch.reminderTime
      }
      if (patch.repeatDays !== undefined) {
        const unique = [...new Set(patch.repeatDays)].sort((a, b) => a - b)
        if (unique.length === 0) throw new ValidationError('Choose at least one repeating day.')
        if (unique.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
          throw new ValidationError('Repeat days must be between Sunday and Saturday.')
        }
        ritual.repeatDays = unique
      }
      if (patch.estimatedMinutes !== undefined) {
        if (
          patch.estimatedMinutes !== null &&
          (!Number.isFinite(patch.estimatedMinutes) ||
            patch.estimatedMinutes < 0 ||
            patch.estimatedMinutes > 1440)
        ) {
          throw new ValidationError('Estimated minutes must be between 0 and 1440.')
        }
        ritual.estimatedMinutes =
          patch.estimatedMinutes === null ? null : Math.round(patch.estimatedMinutes)
      }
    }, now)
  }

  duplicateRitual(id: string, now: Date = new Date()): AppData {
    return this.mutate((data) => {
      const source = data.rituals.find((item) => item.id === id && !item.deletedAt)
      if (!source) throw new ValidationError('That ritual could not be found.')
      const copy: Ritual = {
        ...structuredClone(source),
        id: newId(),
        title: `${source.title} (copy)`,
        order: source.order + 0.5,
        createdAt: now.toISOString(),
        archivedAt: null,
        deletedAt: null
      }
      data.rituals.push(copy)
      normalizeOrder(data.rituals.filter((ritual) => !ritual.deletedAt))
    }, now)
  }

  archiveRitual(id: string, archived: boolean, now: Date = new Date()): AppData {
    return this.mutate((data) => {
      const ritual = data.rituals.find((item) => item.id === id && !item.deletedAt)
      if (!ritual) throw new ValidationError('That ritual could not be found.')
      ritual.archivedAt = archived ? now.toISOString() : null
    }, now)
  }

  deleteRitual(id: string, now: Date = new Date()): AppData {
    return this.mutate((data) => {
      const ritual = data.rituals.find((item) => item.id === id && !item.deletedAt)
      if (!ritual) throw new ValidationError('That ritual could not be found.')
      ritual.deletedAt = now.toISOString()
      ritual.archivedAt = now.toISOString()
    }, now)
  }

  reorderRituals(orderedIds: string[], now: Date = new Date()): AppData {
    return this.mutate((data) => {
      const map = new Map(data.rituals.map((ritual) => [ritual.id, ritual]))
      const placed: Ritual[] = []
      for (const id of orderedIds) {
        const ritual = map.get(id)
        if (ritual && !ritual.deletedAt) {
          placed.push(ritual)
          map.delete(id)
        }
      }
      const remaining = [...map.values()]
        .filter((ritual) => !ritual.deletedAt)
        .sort((a, b) => a.order - b.order)
      const all = [...placed, ...remaining]
      all.forEach((ritual, index) => {
        ritual.order = index
      })
    }, now)
  }

  toggleCompletion(
    id: string,
    dateKey: string,
    completed: boolean,
    now: Date = new Date()
  ): AppData {
    if (!isValidDateKey(dateKey)) throw new ValidationError('That date is not valid.')
    return this.mutate((data) => {
      const ritual = data.rituals.find((item) => item.id === id && !item.deletedAt)
      if (!ritual) throw new ValidationError('That ritual could not be found.')
      let record = data.completions.find(
        (item) => item.dateKey === dateKey && item.ritualId === id
      )
      if (!record) {
        record = {
          dateKey,
          ritualId: id,
          completedAt: null,
          skipped: false,
          snoozedUntil: null
        }
        data.completions.push(record)
      }
      if (completed) {
        record.completedAt = now.toISOString()
        record.skipped = false
        record.snoozedUntil = null
      } else {
        record.completedAt = null
        record.skipped = false
        record.snoozedUntil = null
      }
      pruneRecord(data, record)
    }, now)
  }

  skipRitual(id: string, dateKey: string, skipped: boolean, now: Date = new Date()): AppData {
    if (!isValidDateKey(dateKey)) throw new ValidationError('That date is not valid.')
    return this.mutate((data) => {
      const ritual = data.rituals.find((item) => item.id === id && !item.deletedAt)
      if (!ritual) throw new ValidationError('That ritual could not be found.')
      let record = data.completions.find(
        (item) => item.dateKey === dateKey && item.ritualId === id
      )
      if (!record) {
        record = {
          dateKey,
          ritualId: id,
          completedAt: null,
          skipped: false,
          snoozedUntil: null
        }
        data.completions.push(record)
      }
      record.completedAt = null
      record.skipped = skipped
      record.snoozedUntil = null
      pruneRecord(data, record)
    }, now)
  }

  snoozeRitual(
    id: string,
    dateKey: string,
    option: SnoozeOption,
    now: Date = new Date()
  ): AppData {
    if (!isValidDateKey(dateKey)) throw new ValidationError('That date is not valid.')
    if (!['10m', '1h', 'tomorrow'].includes(option)) {
      throw new ValidationError('Unknown snooze duration.')
    }
    return this.mutate((data) => {
      const ritual = data.rituals.find((item) => item.id === id && !item.deletedAt)
      if (!ritual) throw new ValidationError('That ritual could not be found.')
      let record = data.completions.find(
        (item) => item.dateKey === dateKey && item.ritualId === id
      )
      if (!record) {
        record = {
          dateKey,
          ritualId: id,
          completedAt: null,
          skipped: false,
          snoozedUntil: null
        }
        data.completions.push(record)
      }
      if (record.completedAt) {
        throw new ValidationError('Completed rituals do not need a reminder.')
      }
      record.completedAt = null
      record.skipped = false
      record.snoozedUntil = snoozeUntil(option, ritual, now, data.settings.quietHours).toISOString()
    }, now)
  }

  updateSettings(patch: SettingsPatch, now: Date = new Date()): AppData {
    return this.mutate((data) => {
      if (patch.theme !== undefined && !THEMES.includes(patch.theme)) {
        throw new ValidationError('Unknown theme.')
      }
      const merged = {
        ...data.settings,
        ...patch,
        quietHours: {
          ...data.settings.quietHours,
          ...(patch.quietHours ?? {})
        },
        schemaVersion: SCHEMA_VERSION
      }
      data.settings = normalizeSettings(merged)
    }, now)
  }

  completeOnboarding(input: OnboardingInput, now: Date = new Date()): AppData {
    return this.mutate((data) => {
      data.settings.dailyDigestTime = isValidTimeOfDay(input.dailyDigestTime)
        ? input.dailyDigestTime
        : data.settings.dailyDigestTime
      data.settings.theme = THEMES.includes(input.theme) ? input.theme : data.settings.theme
      data.settings.accent = ['vermilion', 'forest', 'ink'].includes(input.accent)
        ? input.accent
        : data.settings.accent
      data.settings.onboardingComplete = true
      if (data.rituals.filter((ritual) => !ritual.deletedAt).length === 0) {
        const seeded = seedPackRituals(input.packs, now)
        data.rituals.push(...seeded)
      }
    }, now)
  }

  exportToText(now: Date = new Date()): string {
    return serializeExport(this.data, now)
  }

  importFromText(text: string, now: Date = new Date()): AppData {
    const imported = parseImportedJson(text)
    this.backupCurrent('pre-import')
    this.dataValue = imported
    this.dataValue.updatedAt = now.toISOString()
    this.save()
    return this.data
  }

  reset(now: Date = new Date()): AppData {
    this.backupCurrent('pre-reset')
    this.dataValue = createDefaultData(now)
    this.save()
    return this.data
  }

  private mutate(mutator: (data: AppData) => void, now: Date): AppData {
    const draft = structuredClone(this.data)
    mutator(draft)
    draft.updatedAt = now.toISOString()
    const validated = validateAndMigrateAppData(draft, { now }).data
    validated.updatedAt = now.toISOString()
    this.dataValue = validated
    this.save()
    return this.data
  }

  private save(): void {
    const json = `${JSON.stringify(this.data, null, 2)}\n`
    if (existsSync(this.primaryPath)) {
      try {
        const existing = JSON.parse(readFileSync(this.primaryPath, 'utf8')) as unknown
        validateAndMigrateAppData(existing)
        copyFileSync(this.primaryPath, this.backupPath)
      } catch {
        // Never overwrite a good backup with a corrupt primary file.
      }
    }
    this.writeAtomic(json)
  }

  private writeAtomic(json: string): void {
    mkdirSync(this.directory, { recursive: true })
    const temp = join(this.directory, `.data-${process.pid}-${Date.now()}.tmp`)
    const fd = openSync(temp, 'w')
    try {
      writeSync(fd, json, null, 'utf8')
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
    try {
      renameSync(temp, this.primaryPath)
    } catch (error) {
      // Windows can occasionally refuse a replace; fall back to a copy.
      try {
        copyFileSync(temp, this.primaryPath)
        unlinkSync(temp)
      } catch {
        throw error
      }
    }
  }

  private backupCurrent(reason: string): void {
    if (!existsSync(this.primaryPath)) return
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const target = join(this.directory, `data.${reason}-${stamp}.json`)
    try {
      copyFileSync(this.primaryPath, target)
    } catch (error) {
      console.error('[store] Could not create safety backup:', error)
    }
  }

  private quarantineCorruptFiles(): void {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    for (const [file, label] of [
      [this.primaryPath, 'primary'],
      [this.backupPath, 'backup']
    ] as const) {
      if (!existsSync(file)) continue
      try {
        copyFileSync(file, join(this.directory, `data.corrupt-${label}-${stamp}.json`))
      } catch (error) {
        console.error('[store] Could not quarantine corrupt file:', error)
      }
    }
  }
}

function normalizeOrder(rituals: Ritual[]): void {
  rituals
    .sort((a, b) => a.order - b.order)
    .forEach((ritual, index) => {
      ritual.order = index
    })
}

function pruneRecord(data: AppData, record: CompletionRecord): void {
  if (record.completedAt || record.skipped || record.snoozedUntil) return
  const index = data.completions.findIndex(
    (item) => item.dateKey === record.dateKey && item.ritualId === record.ritualId
  )
  if (index >= 0) data.completions.splice(index, 1)
}

import { afterEach, describe, expect, it } from 'vitest'
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RitualStore } from '../src/main/store'
import { parseImportedJson, validateAndMigrateAppData } from '../src/shared/validation'
import { toDateKey } from '../src/shared/date'

const NOW = new Date(2026, 4, 18, 9, 0)
const dirs: string[] = []

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ritual-test-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('JSON persistence', () => {
  it('writes and reloads rituals with an atomic file', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createRitual({ title: 'Light a candle', timeOfDay: 'evening' }, NOW)
    store.createRitual({ title: 'Open the window', timeOfDay: 'morning' }, NOW)

    expect(existsSync(join(dir, 'data.json'))).toBe(true)
    expect(existsSync(join(dir, 'data.json.bak'))).toBe(true)
    expect(readdirSync(dir).some((name) => name.endsWith('.tmp'))).toBe(false)

    const reloaded = new RitualStore(dir)
    const data = reloaded.load(NOW)
    expect(data.rituals.map((ritual) => ritual.title)).toEqual(['Light a candle', 'Open the window'])
    expect(data.rituals[0]?.repeatDays).toHaveLength(7)
  })

  it('falls back to the .bak file when the primary is corrupt', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createRitual({ title: 'First', timeOfDay: 'morning' }, NOW)
    store.createRitual({ title: 'Second', timeOfDay: 'morning' }, NOW)
    writeFileSync(join(dir, 'data.json'), '{ not json', 'utf8')

    const reloaded = new RitualStore(dir)
    const data = reloaded.load(NOW)
    expect(data.rituals.length).toBeGreaterThan(0)
    expect(JSON.parse(readFileSync(join(dir, 'data.json'), 'utf8'))).toBeTruthy()
  })

  it('quarantines corrupt files and starts clean without crashing', () => {
    const dir = tempDir()
    writeFileSync(join(dir, 'data.json'), '{ nope', 'utf8')
    writeFileSync(join(dir, 'data.json.bak'), 'also nope', 'utf8')
    const store = new RitualStore(dir)
    const data = store.load(NOW)
    expect(data.rituals).toEqual([])
    expect(data.settings.onboardingComplete).toBe(false)
    expect(readdirSync(dir).some((name) => name.startsWith('data.corrupt-primary'))).toBe(true)
    expect(readdirSync(dir).some((name) => name.startsWith('data.corrupt-backup'))).toBe(true)
  })

  it('migrates legacy schema 0 data and backs up before doing so', () => {
    const dir = tempDir()
    const legacy = {
      schemaVersion: 0,
      rituals: [
        {
          id: 'old-1',
          title: 'Old ritual',
          timeOfDay: 'morning',
          createdAt: new Date(2026, 3, 1).toISOString()
        }
      ],
      completions: [],
      settings: { theme: 'dark' }
    }
    writeFileSync(join(dir, 'data.json'), JSON.stringify(legacy), 'utf8')
    const store = new RitualStore(dir)
    const data = store.load(NOW)
    expect(data.rituals[0]?.title).toBe('Old ritual')
    expect(data.rituals[0]?.note).toBe('')
    expect(data.rituals[0]?.repeatDays).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(data.settings.theme).toBe('dark')
    expect(data.settings.notificationsEnabled).toBe(true)
    expect(data.schemaVersion).toBe(1)
    expect(readdirSync(dir).some((name) => name.startsWith('data.pre-migration-v0'))).toBe(true)
  })

  it('round-trips an export through import', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createRitual(
      { title: 'Evening pages', note: 'Three lines.', timeOfDay: 'evening', reminderTime: '21:30' },
      NOW
    )
    const ritual = store.data.rituals[0]
    expect(ritual).toBeDefined()
    store.toggleCompletion(ritual!.id, toDateKey(NOW), true, NOW)
    const exported = store.exportToText(NOW)
    const parsed = parseImportedJson(exported)
    expect(parsed.rituals[0]?.title).toBe('Evening pages')
    expect(parsed.completions).toHaveLength(1)

    const otherDir = tempDir()
    const other = new RitualStore(otherDir)
    other.load(NOW)
    other.importFromText(exported, NOW)
    expect(other.data.rituals[0]?.title).toBe('Evening pages')
    expect(other.data.completions[0]?.completedAt).toBeTruthy()
    expect(readdirSync(otherDir).some((name) => name.startsWith('data.pre-import'))).toBe(true)
  })

  it('rejects malformed imports with a clear error and preserves current data', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createRitual({ title: 'Keep me', timeOfDay: 'morning' }, NOW)
    expect(() => store.importFromText('{ broken', NOW)).toThrow(/valid JSON/i)
    expect(store.data.rituals[0]?.title).toBe('Keep me')

    const malformed = JSON.stringify({
      schemaVersion: 1,
      rituals: [{ id: 'x', title: '', timeOfDay: 'noon', repeatDays: [0] }],
      completions: [],
      settings: {}
    })
    expect(() => store.importFromText(malformed, NOW)).toThrow(/title cannot be empty/i)
    expect(store.data.rituals[0]?.title).toBe('Keep me')
  })

  it('backs up before a full reset', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createRitual({ title: 'Temporary', timeOfDay: 'morning' }, NOW)
    store.reset(NOW)
    expect(store.data.rituals).toHaveLength(0)
    expect(readdirSync(dir).some((name) => name.startsWith('data.pre-reset'))).toBe(true)
  })
})

describe('import validation', () => {
  it('rejects future schema versions', () => {
    expect(() =>
      validateAndMigrateAppData({ schemaVersion: 99, rituals: [], completions: [], settings: {} })
    ).toThrow(/newer version/i)
  })

  it('rejects duplicate ritual ids and duplicate check-ins', () => {
    const ritual = {
      id: 'same',
      title: 'One',
      note: '',
      icon: 'sun',
      colorTag: 'gold',
      timeOfDay: 'morning',
      reminderTime: null,
      repeatDays: [1],
      estimatedMinutes: null,
      order: 1,
      createdAt: NOW.toISOString(),
      archivedAt: null
    }
    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 1,
        rituals: [ritual, { ...ritual, order: 2 }],
        completions: [],
        settings: { onboardingComplete: true }
      })
    ).toThrow(/same id/i)

    const completion = {
      dateKey: '2026-05-18',
      ritualId: 'same',
      completedAt: NOW.toISOString(),
      skipped: false,
      snoozedUntil: null
    }
    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 1,
        rituals: [ritual],
        completions: [completion, completion],
        settings: { onboardingComplete: true }
      })
    ).toThrow(/duplicate check-ins/i)
  })

  it('rejects invalid local date keys and times', () => {
    const ritual = {
      id: 'one',
      title: 'One',
      note: '',
      icon: 'sun',
      colorTag: 'gold',
      timeOfDay: 'morning',
      reminderTime: '25:99',
      repeatDays: [1],
      estimatedMinutes: null,
      order: 1,
      createdAt: NOW.toISOString(),
      archivedAt: null
    }
    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 1,
        rituals: [ritual],
        completions: [],
        settings: {}
      })
    ).toThrow(/reminderTime/i)

    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 1,
        rituals: [{ ...ritual, reminderTime: null }],
        completions: [
          { dateKey: '2026-02-30', ritualId: 'one', completedAt: null, skipped: false, snoozedUntil: null }
        ],
        settings: {}
      })
    ).toThrow(/dateKey/i)
  })
})

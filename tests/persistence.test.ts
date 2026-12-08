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
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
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
    expect(data.schemaVersion).toBe(4)
    expect(data.library).toEqual([])
    expect(data.journal).toEqual([])
    expect(data.stash).toEqual([])
    expect(data.alarms).toEqual([])
    expect(readdirSync(dir).some((name) => name.startsWith('data.pre-migration-v0'))).toBe(true)
  })

  it('migrates schema 1 data by adding empty library, journal and stash collections', () => {
    const dir = tempDir()
    const legacy = {
      schemaVersion: 1,
      rituals: [],
      completions: [],
      settings: { onboardingComplete: true, theme: 'light' }
    }
    writeFileSync(join(dir, 'data.json'), JSON.stringify(legacy), 'utf8')
    const store = new RitualStore(dir)
    const data = store.load(NOW)
    expect(data.schemaVersion).toBe(4)
    expect(data.library).toEqual([])
    expect(data.journal).toEqual([])
    expect(data.stash).toEqual([])
    expect(data.alarms).toEqual([])
    expect(readdirSync(dir).some((name) => name.startsWith('data.pre-migration-v1'))).toBe(true)
  })

  it('migrates schema 2 data by adding an empty stash', () => {
    const dir = tempDir()
    const legacy = {
      schemaVersion: 2,
      rituals: [],
      completions: [],
      library: [],
      journal: [],
      settings: { onboardingComplete: true, theme: 'dark' }
    }
    writeFileSync(join(dir, 'data.json'), JSON.stringify(legacy), 'utf8')
    const store = new RitualStore(dir)
    const data = store.load(NOW)
    expect(data.schemaVersion).toBe(4)
    expect(data.stash).toEqual([])
    expect(data.alarms).toEqual([])
    expect(data.settings.theme).toBe('dark')
    expect(readdirSync(dir).some((name) => name.startsWith('data.pre-migration-v2'))).toBe(true)
  })

  it('migrates schema 3 data by adding an empty alarm list', () => {
    const dir = tempDir()
    const legacy = {
      schemaVersion: 3,
      rituals: [],
      completions: [],
      library: [],
      journal: [],
      stash: [],
      settings: { onboardingComplete: true, theme: 'light' }
    }
    writeFileSync(join(dir, 'data.json'), JSON.stringify(legacy), 'utf8')
    const store = new RitualStore(dir)
    const data = store.load(NOW)
    expect(data.schemaVersion).toBe(4)
    expect(data.alarms).toEqual([])
    expect(readdirSync(dir).some((name) => name.startsWith('data.pre-migration-v3'))).toBe(true)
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

  it('keeps one journal page per day and saves edits in place', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    const dateKey = toDateKey(NOW)
    store.saveJournal({ dateKey, title: 'Morning', body: 'First lines.', mood: 'steady' }, NOW)
    store.saveJournal({ dateKey, title: 'Morning', body: 'Better lines.', mood: 'bright' }, NOW)
    expect(store.data.journal).toHaveLength(1)
    expect(store.data.journal[0]?.body).toBe('Better lines.')
    expect(store.data.journal[0]?.mood).toBe('bright')

    const reloaded = new RitualStore(dir)
    const data = reloaded.load(NOW)
    expect(data.journal[0]?.body).toBe('Better lines.')

    store.deleteJournal(dateKey, NOW)
    expect(store.data.journal).toHaveLength(0)
  })

  it('creates, edits, pins and removes library keepsakes', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createLibraryItem(
      {
        kind: 'link',
        title: 'A good read',
        url: 'example.com/article',
        note: 'For later.'
      },
      NOW
    )
    const item = store.data.library[0]
    expect(item?.url).toBe('https://example.com/article')
    expect(item?.pinned).toBe(false)

    store.updateLibraryItem(
      item!.id,
      { kind: 'note', url: null, title: 'A good thought', image: TINY_PNG },
      NOW
    )
    expect(store.data.library[0]?.kind).toBe('note')
    expect(store.data.library[0]?.url).toBeNull()
    expect(store.data.library[0]?.image).toBe(TINY_PNG)

    store.toggleLibraryPin(item!.id, NOW)
    expect(store.data.library[0]?.pinned).toBe(true)

    store.deleteLibraryItem(item!.id, NOW)
    expect(store.data.library).toHaveLength(0)
  })

  it('creates, moves, lends and removes stash items', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createStashItem(
      {
        name: 'Passport',
        location: 'Study',
        container: 'Fireproof box',
        note: 'Blue folder.',
        image: TINY_PNG
      },
      NOW
    )
    const item = store.data.stash[0]
    expect(item?.name).toBe('Passport')
    expect(item?.lastSeenAt).toBe(NOW.toISOString())
    expect(item?.borrowedBy).toBeNull()

    const later = new Date(2026, 4, 20, 18, 30)
    store.updateStashItem(item!.id, { location: 'Hallway', container: 'Top shelf' }, later)
    expect(store.data.stash[0]?.location).toBe('Hallway')
    expect(store.data.stash[0]?.lastSeenAt).toBe(later.toISOString())

    store.setStashBorrower(item!.id, 'Sam', later)
    expect(store.data.stash[0]?.borrowedBy).toBe('Sam')
    expect(store.data.stash[0]?.borrowedAt).toBe(later.toISOString())

    store.setStashBorrower(item!.id, null, later)
    expect(store.data.stash[0]?.borrowedBy).toBeNull()
    expect(store.data.stash[0]?.borrowedAt).toBeNull()

    store.markStashSeen(item!.id, new Date(2026, 4, 21, 8, 0))
    expect(store.data.stash[0]?.lastSeenAt).toBe(new Date(2026, 4, 21, 8, 0).toISOString())

    const reloaded = new RitualStore(dir)
    const data = reloaded.load(NOW)
    expect(data.stash[0]?.image).toBe(TINY_PNG)

    store.deleteStashItem(item!.id, later)
    expect(store.data.stash).toHaveLength(0)
  })

  it('creates, edits, snoozes and clears alarms', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createAlarm({ label: 'Morning pages', time: '07:30', repeatDays: [] }, NOW)
    const alarm = store.data.alarms[0]
    expect(alarm?.label).toBe('Morning pages')
    expect(alarm?.dateKey).toBe(toDateKey(new Date(2026, 4, 19)))
    expect(alarm?.repeatDays).toEqual([])
    expect(alarm?.enabled).toBe(true)

    store.updateAlarm(alarm!.id, { time: '08:00', repeatDays: [1, 2, 3, 4, 5], dateKey: null }, NOW)
    expect(store.data.alarms[0]?.time).toBe('08:00')
    expect(store.data.alarms[0]?.dateKey).toBeNull()
    expect(store.data.alarms[0]?.repeatDays).toEqual([1, 2, 3, 4, 5])

    store.snoozeAlarm(alarm!.id, '10m', NOW)
    expect(store.data.alarms[0]?.snoozedUntil).toBe(
      new Date(2026, 4, 18, 9, 10).toISOString()
    )

    store.markAlarmFired(alarm!.id, new Date(2026, 4, 18, 9, 10), NOW)
    expect(store.data.alarms[0]?.snoozedUntil).toBeNull()
    expect(store.data.alarms[0]?.lastFiredAt).toBe(
      new Date(2026, 4, 18, 9, 10).toISOString()
    )
    expect(store.data.alarms[0]?.enabled).toBe(true)

    store.toggleAlarm(alarm!.id, false, NOW)
    expect(store.data.alarms[0]?.enabled).toBe(false)

    const reloaded = new RitualStore(dir)
    const data = reloaded.load(NOW)
    expect(data.alarms[0]?.label).toBe('Morning pages')

    store.deleteAlarm(alarm!.id, NOW)
    expect(store.data.alarms).toHaveLength(0)
  })

  it('re-arms a finished one-off alarm when its schedule is edited', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createAlarm({ label: 'One off', time: '09:30', repeatDays: [] }, NOW)
    const alarm = store.data.alarms[0]
    expect(alarm?.dateKey).toBe(toDateKey(NOW))

    store.markAlarmFired(alarm!.id, new Date(2026, 4, 18, 9, 30), NOW)
    expect(store.data.alarms[0]?.enabled).toBe(false)

    store.updateAlarm(
      alarm!.id,
      { label: 'One off, again', time: '10:30', repeatDays: [], dateKey: toDateKey(NOW) },
      NOW
    )
    expect(store.data.alarms[0]?.enabled).toBe(true)
    expect(store.data.alarms[0]?.time).toBe('10:30')
  })

  it('round-trips alarms through export and import', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.createAlarm(
      { label: 'Train', time: '06:40', repeatDays: [1, 2, 3, 4, 5] },
      NOW
    )
    const exported = store.exportToText(NOW)

    const other = new RitualStore(tempDir())
    other.load(NOW)
    other.importFromText(exported, NOW)
    expect(other.data.alarms[0]?.label).toBe('Train')
    expect(other.data.alarms[0]?.repeatDays).toEqual([1, 2, 3, 4, 5])
    expect(other.data.alarms[0]?.dateKey).toBeNull()
  })

  it('round-trips journal pages, library pictures and stash items through export and import', () => {
    const dir = tempDir()
    const store = new RitualStore(dir)
    store.load(NOW)
    store.saveJournal(
      { dateKey: toDateKey(NOW), title: 'A page', body: 'Kept locally.', mood: 'grateful' },
      NOW
    )
    store.createLibraryItem(
      { kind: 'link', title: 'Reference', url: 'https://example.com', image: TINY_PNG },
      NOW
    )
    store.createStashItem(
      { name: 'Spare keys', location: 'Hallway', container: 'Key hook' },
      NOW
    )
    const exported = store.exportToText(NOW)

    const other = new RitualStore(tempDir())
    other.load(NOW)
    other.importFromText(exported, NOW)
    expect(other.data.journal[0]?.title).toBe('A page')
    expect(other.data.journal[0]?.mood).toBe('grateful')
    expect(other.data.library[0]?.title).toBe('Reference')
    expect(other.data.library[0]?.image).toBe(TINY_PNG)
    expect(other.data.stash[0]?.name).toBe('Spare keys')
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

  it('rejects invalid alarms and duplicate alarm ids', () => {
    const base = {
      label: 'Wake',
      time: '07:00',
      dateKey: null,
      repeatDays: [1],
      enabled: true,
      snoozedUntil: null,
      lastFiredAt: null,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString()
    }
    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 4,
        rituals: [],
        completions: [],
        alarms: [{ ...base, id: 'bad-time', time: '25:99' }],
        settings: {}
      })
    ).toThrow(/time/i)

    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 4,
        rituals: [],
        completions: [],
        alarms: [
          { ...base, id: 'same' },
          { ...base, id: 'same' }
        ],
        settings: {}
      })
    ).toThrow(/same id/i)
  })

  it('rejects two journal pages for the same day', () => {
    const page = {
      id: 'page-1',
      dateKey: '2026-05-18',
      title: 'One day',
      body: 'Words.',
      mood: 'steady',
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString()
    }
    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 2,
        rituals: [],
        completions: [],
        journal: [page, { ...page, id: 'page-2' }],
        settings: {}
      })
    ).toThrow(/two journal entries/i)
  })

  it('rejects unsafe links and non-image attachments', () => {
    const base = {
      kind: 'link',
      title: 'Bad',
      note: '',
      pinned: false,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString()
    }
    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 2,
        rituals: [],
        completions: [],
        library: [{ ...base, id: 'bad-link', url: 'javascript:alert(1)' }],
        settings: {}
      })
    ).toThrow(/valid http or https/i)

    expect(() =>
      validateAndMigrateAppData({
        schemaVersion: 2,
        rituals: [],
        completions: [],
        library: [
          {
            ...base,
            id: 'bad-image',
            kind: 'note',
            url: null,
            image: 'data:text/plain;base64,aGk='
          }
        ],
        settings: {}
      })
    ).toThrow(/PNG|data URL/i)
  })
})

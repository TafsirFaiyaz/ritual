import type { AppData, QuietHours, Settings } from './types'
import { SCHEMA_VERSION } from './types'

export const DEFAULT_QUIET_HOURS: QuietHours = {
  enabled: false,
  start: '22:00',
  end: '07:00'
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: 'vermilion',
  dailyDigestTime: '08:00',
  notificationsEnabled: true,
  quietHours: { ...DEFAULT_QUIET_HOURS },
  launchAtLogin: false,
  minimizeToTray: true,
  closeToTray: true,
  reduceMotion: false,
  sound: true,
  onboardingComplete: false,
  remindersPaused: false,
  schemaVersion: SCHEMA_VERSION
}

export function createDefaultData(now: Date = new Date()): AppData {
  const iso = now.toISOString()
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: iso,
    updatedAt: iso,
    rituals: [],
    completions: [],
    library: [],
    journal: [],
    stash: [],
    alarms: [],
    settings: {
      ...DEFAULT_SETTINGS,
      quietHours: { ...DEFAULT_QUIET_HOURS }
    }
  }
}

export function newId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

import type {
  AlarmInput,
  AlarmPatch,
  AlarmSnoozeOption,
  AppSnapshot,
  JournalInput,
  LibraryItemInput,
  LibraryItemPatch,
  OnboardingInput,
  RitualInput,
  RitualPatch,
  SettingsPatch,
  SnoozeOption,
  StashItemInput,
  StashItemPatch
} from './types'

export const IPC = {
  getSnapshot: 'ritual:get-snapshot',
  createRitual: 'ritual:create-ritual',
  updateRitual: 'ritual:update-ritual',
  duplicateRitual: 'ritual:duplicate-ritual',
  archiveRitual: 'ritual:archive-ritual',
  deleteRitual: 'ritual:delete-ritual',
  reorderRituals: 'ritual:reorder-rituals',
  toggleCompletion: 'ritual:toggle-completion',
  skipRitual: 'ritual:skip-ritual',
  snoozeRitual: 'ritual:snooze-ritual',
  saveJournal: 'ritual:save-journal',
  deleteJournal: 'ritual:delete-journal',
  createLibraryItem: 'ritual:create-library-item',
  updateLibraryItem: 'ritual:update-library-item',
  deleteLibraryItem: 'ritual:delete-library-item',
  toggleLibraryPin: 'ritual:toggle-library-pin',
  createStashItem: 'ritual:create-stash-item',
  updateStashItem: 'ritual:update-stash-item',
  deleteStashItem: 'ritual:delete-stash-item',
  markStashSeen: 'ritual:mark-stash-seen',
  setStashBorrower: 'ritual:set-stash-borrower',
  createAlarm: 'ritual:create-alarm',
  updateAlarm: 'ritual:update-alarm',
  deleteAlarm: 'ritual:delete-alarm',
  toggleAlarm: 'ritual:toggle-alarm',
  snoozeAlarm: 'ritual:snooze-alarm',
  pickImage: 'ritual:pick-image',
  openExternal: 'ritual:open-external',
  updateSettings: 'ritual:update-settings',
  completeOnboarding: 'ritual:complete-onboarding',
  exportData: 'ritual:export-data',
  importData: 'ritual:import-data',
  resetData: 'ritual:reset-data',
  revealDataFolder: 'ritual:reveal-data-folder',
  windowMinimize: 'ritual:window-minimize',
  windowToggleMaximize: 'ritual:window-toggle-maximize',
  windowClose: 'ritual:window-close',
  windowIsMaximized: 'ritual:window-is-maximized',
  // Main -> renderer events
  snapshot: 'ritual:snapshot',
  openRitual: 'ritual:open-ritual',
  quickAdd: 'ritual:quick-add',
  reminderFired: 'ritual:reminder-fired',
  alarmFired: 'ritual:alarm-fired',
  windowState: 'ritual:window-state',
  smokeConfigure: 'ritual:smoke-configure'
} as const

export type AppRoute =
  | 'today'
  | 'rituals'
  | 'journal'
  | 'library'
  | 'stash'
  | 'alarms'
  | 'history'
  | 'settings'

export interface OpenRitualEvent {
  ritualId: string | null
  dateKey: string
  source: 'notification' | 'tray' | 'app'
}

export interface ReminderFiredEvent {
  ritualId: string | null
  title: string
  body: string
  kind: 'ritual' | 'digest' | 'snooze'
  dateKey: string
  at: string
}

export interface AlarmFiredEvent {
  alarmId: string
  label: string
  time: string
  at: string
}

export interface SmokeConfigureEvent {
  route: AppRoute | 'onboarding'
}

export interface WindowStateEvent {
  maximized: boolean
}

export interface ImportResult {
  canceled: boolean
  snapshot?: AppSnapshot
  filePath?: string
}

export interface ExportResult {
  canceled: boolean
  filePath?: string
}

export interface PickImageResult {
  canceled: boolean
  dataUrl?: string
  name?: string
}

export interface RitualBridge {
  getSnapshot(): Promise<AppSnapshot>
  createRitual(input: RitualInput): Promise<AppSnapshot>
  updateRitual(id: string, patch: RitualPatch): Promise<AppSnapshot>
  duplicateRitual(id: string): Promise<AppSnapshot>
  archiveRitual(id: string, archived: boolean): Promise<AppSnapshot>
  deleteRitual(id: string): Promise<AppSnapshot>
  reorderRituals(orderedIds: string[]): Promise<AppSnapshot>
  toggleCompletion(id: string, dateKey: string, completed: boolean): Promise<AppSnapshot>
  skipRitual(id: string, dateKey: string, skipped: boolean): Promise<AppSnapshot>
  snoozeRitual(id: string, dateKey: string, option: SnoozeOption): Promise<AppSnapshot>
  saveJournal(input: JournalInput): Promise<AppSnapshot>
  deleteJournal(dateKey: string): Promise<AppSnapshot>
  createLibraryItem(input: LibraryItemInput): Promise<AppSnapshot>
  updateLibraryItem(id: string, patch: LibraryItemPatch): Promise<AppSnapshot>
  deleteLibraryItem(id: string): Promise<AppSnapshot>
  toggleLibraryPin(id: string): Promise<AppSnapshot>
  createStashItem(input: StashItemInput): Promise<AppSnapshot>
  updateStashItem(id: string, patch: StashItemPatch): Promise<AppSnapshot>
  deleteStashItem(id: string): Promise<AppSnapshot>
  markStashSeen(id: string): Promise<AppSnapshot>
  setStashBorrower(id: string, borrower: string | null): Promise<AppSnapshot>
  createAlarm(input: AlarmInput): Promise<AppSnapshot>
  updateAlarm(id: string, patch: AlarmPatch): Promise<AppSnapshot>
  deleteAlarm(id: string): Promise<AppSnapshot>
  toggleAlarm(id: string, enabled: boolean): Promise<AppSnapshot>
  snoozeAlarm(id: string, option: AlarmSnoozeOption): Promise<AppSnapshot>
  pickImage(): Promise<PickImageResult>
  openExternal(url: string): Promise<void>
  updateSettings(patch: SettingsPatch): Promise<AppSnapshot>
  completeOnboarding(input: OnboardingInput): Promise<AppSnapshot>
  exportData(): Promise<ExportResult>
  importData(): Promise<ImportResult>
  resetData(): Promise<AppSnapshot>
  revealDataFolder(): Promise<void>
  windowMinimize(): Promise<void>
  windowToggleMaximize(): Promise<boolean>
  windowClose(): Promise<void>
  windowIsMaximized(): Promise<boolean>
  onSnapshot(callback: (snapshot: AppSnapshot) => void): () => void
  onOpenRitual(callback: (event: OpenRitualEvent) => void): () => void
  onQuickAdd(callback: () => void): () => void
  onReminderFired(callback: (event: ReminderFiredEvent) => void): () => void
  onAlarmFired(callback: (event: AlarmFiredEvent) => void): () => void
  onWindowState(callback: (event: WindowStateEvent) => void): () => void
  onSmokeConfigure(callback: (event: SmokeConfigureEvent) => void): () => void
}

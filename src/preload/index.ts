import { contextBridge, ipcRenderer } from 'electron'
import type {
  AlarmFiredEvent,
  OpenRitualEvent,
  ReminderFiredEvent,
  RitualBridge,
  SmokeConfigureEvent,
  WindowStateEvent
} from '@shared/ipc'
import { IPC } from '@shared/ipc'

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const bridge: RitualBridge = {
  getSnapshot: () => ipcRenderer.invoke(IPC.getSnapshot),
  createRitual: (input) => ipcRenderer.invoke(IPC.createRitual, input),
  updateRitual: (id, patch) => ipcRenderer.invoke(IPC.updateRitual, id, patch),
  duplicateRitual: (id) => ipcRenderer.invoke(IPC.duplicateRitual, id),
  archiveRitual: (id, archived) => ipcRenderer.invoke(IPC.archiveRitual, id, archived),
  deleteRitual: (id) => ipcRenderer.invoke(IPC.deleteRitual, id),
  reorderRituals: (orderedIds) => ipcRenderer.invoke(IPC.reorderRituals, orderedIds),
  toggleCompletion: (id, dateKey, completed) =>
    ipcRenderer.invoke(IPC.toggleCompletion, id, dateKey, completed),
  skipRitual: (id, dateKey, skipped) =>
    ipcRenderer.invoke(IPC.skipRitual, id, dateKey, skipped),
  snoozeRitual: (id, dateKey, option) => ipcRenderer.invoke(IPC.snoozeRitual, id, dateKey, option),
  saveJournal: (input) => ipcRenderer.invoke(IPC.saveJournal, input),
  deleteJournal: (dateKey) => ipcRenderer.invoke(IPC.deleteJournal, dateKey),
  createLibraryItem: (input) => ipcRenderer.invoke(IPC.createLibraryItem, input),
  updateLibraryItem: (id, patch) => ipcRenderer.invoke(IPC.updateLibraryItem, id, patch),
  deleteLibraryItem: (id) => ipcRenderer.invoke(IPC.deleteLibraryItem, id),
  toggleLibraryPin: (id) => ipcRenderer.invoke(IPC.toggleLibraryPin, id),
  createStashItem: (input) => ipcRenderer.invoke(IPC.createStashItem, input),
  updateStashItem: (id, patch) => ipcRenderer.invoke(IPC.updateStashItem, id, patch),
  deleteStashItem: (id) => ipcRenderer.invoke(IPC.deleteStashItem, id),
  markStashSeen: (id) => ipcRenderer.invoke(IPC.markStashSeen, id),
  setStashBorrower: (id, borrower) => ipcRenderer.invoke(IPC.setStashBorrower, id, borrower),
  createAlarm: (input) => ipcRenderer.invoke(IPC.createAlarm, input),
  updateAlarm: (id, patch) => ipcRenderer.invoke(IPC.updateAlarm, id, patch),
  deleteAlarm: (id) => ipcRenderer.invoke(IPC.deleteAlarm, id),
  toggleAlarm: (id, enabled) => ipcRenderer.invoke(IPC.toggleAlarm, id, enabled),
  snoozeAlarm: (id, option) => ipcRenderer.invoke(IPC.snoozeAlarm, id, option),
  pickImage: () => ipcRenderer.invoke(IPC.pickImage),
  openExternal: (url) => ipcRenderer.invoke(IPC.openExternal, url),
  updateSettings: (patch) => ipcRenderer.invoke(IPC.updateSettings, patch),
  completeOnboarding: (input) => ipcRenderer.invoke(IPC.completeOnboarding, input),
  exportData: () => ipcRenderer.invoke(IPC.exportData),
  importData: () => ipcRenderer.invoke(IPC.importData),
  resetData: () => ipcRenderer.invoke(IPC.resetData),
  revealDataFolder: () => ipcRenderer.invoke(IPC.revealDataFolder),
  windowMinimize: () => ipcRenderer.invoke(IPC.windowMinimize),
  windowToggleMaximize: () => ipcRenderer.invoke(IPC.windowToggleMaximize),
  windowClose: () => ipcRenderer.invoke(IPC.windowClose),
  windowIsMaximized: () => ipcRenderer.invoke(IPC.windowIsMaximized),
  onSnapshot: (callback) => subscribe(IPC.snapshot, callback),
  onOpenRitual: (callback) => subscribe<OpenRitualEvent>(IPC.openRitual, callback),
  onQuickAdd: (callback) => subscribe<void>(IPC.quickAdd, callback),
  onReminderFired: (callback) => subscribe<ReminderFiredEvent>(IPC.reminderFired, callback),
  onAlarmFired: (callback) => subscribe<AlarmFiredEvent>(IPC.alarmFired, callback),
  onWindowState: (callback) => subscribe<WindowStateEvent>(IPC.windowState, callback),
  onSmokeConfigure: (callback) => subscribe<SmokeConfigureEvent>(IPC.smokeConfigure, callback)
}

contextBridge.exposeInMainWorld('ritual', bridge)

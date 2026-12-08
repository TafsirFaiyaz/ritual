import {
  app,
  BrowserWindow,
  Menu,
  nativeTheme,
  Notification,
  powerMonitor,
  type NotificationConstructorOptions
} from 'electron'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AppSnapshot, ReminderCandidate, Settings } from '@shared/types'
import { buildDemoData } from '@shared/demo'
import { formatTime12 } from '@shared/date'
import {
  IPC,
  type AlarmFiredEvent,
  type OpenRitualEvent,
  type ReminderFiredEvent
} from '@shared/ipc'
import { RitualStore } from './store'
import { RitualWindow, resolveRendererFile } from './window'
import { RitualTray } from './tray'
import { ReminderScheduler } from './scheduler'
import { registerIpc } from './ipc'
import { runSmokeTest } from './smoke'

const isSmokeTest = process.argv.includes('--smoke-test')
const startHidden = process.argv.includes('--hidden')
const smokeDir = isSmokeTest ? mkdtempSync(join(tmpdir(), 'ritual-smoke-')) : null
const dataDir = process.env.RITUAL_DATA_DIR?.trim() || smokeDir || join(app.getPath('appData'), 'Ritual')

app.setName('Ritual')
app.setAppUserModelId('com.tafsirfaiyaz.ritual')
if (smokeDir || process.env.RITUAL_DATA_DIR) {
  app.setPath('userData', dataDir)
}
if (isSmokeTest) {
  app.commandLine.appendSwitch('force-device-scale-factor', '1')
}

let store: RitualStore
let ritualWindow: RitualWindow
let tray: RitualTray | null = null
let scheduler: ReminderScheduler | null = null
let isQuitting = false
let hideNoticeShown = false
const liveNotifications = new Set<Notification>()

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, argv) => {
    ritualWindow?.show()
    if (argv.includes('--quick-add')) {
      ritualWindow?.send(IPC.quickAdd)
    }
  })

  app.on('before-quit', () => {
    isQuitting = true
    ritualWindow?.setQuitting(true)
    scheduler?.stop()
    tray?.destroy()
    for (const notification of liveNotifications) notification.close()
    liveNotifications.clear()
  })

  app.on('window-all-closed', () => {
    if (!store?.data.settings.closeToTray) app.quit()
  })

  app.on('activate', () => {
    ritualWindow?.show()
  })

  void app.whenReady().then(bootstrap)
}

function getWindow(): BrowserWindow | null {
  return ritualWindow?.window ?? null
}

function getSnapshot(): AppSnapshot {
  return store.getSnapshot({
    appVersion: app.getVersion(),
    platform: process.platform,
    isPackaged: app.isPackaged,
    isSmokeTest
  })
}

function applyPlatformSettings(settings: Settings): void {
  ritualWindow?.updateBackground(settings.theme)
  if (app.isPackaged) {
    try {
      app.setLoginItemSettings({
        openAtLogin: settings.launchAtLogin,
        args: ['--hidden']
      })
    } catch (error) {
      console.error('[main] Could not update login item settings:', error)
    }
  }
}

function publish(): AppSnapshot {
  const snapshot = getSnapshot()
  tray?.update()
  scheduler?.refresh()
  applyPlatformSettings(store.data.settings)
  ritualWindow?.send(IPC.snapshot, snapshot)
  return snapshot
}

function deliverReminder(candidate: ReminderCandidate): void {
  if (candidate.kind === 'alarm') {
    deliverAlarm(candidate)
    return
  }

  const settings = store.data.settings
  const payload: ReminderFiredEvent = {
    ritualId: candidate.ritualId,
    title: candidate.title,
    body: candidate.body,
    kind: candidate.kind,
    dateKey: candidate.dateKey,
    at: candidate.at.toISOString()
  }
  ritualWindow?.send(IPC.reminderFired, payload)

  if (!Notification.isSupported()) return
  const options: NotificationConstructorOptions = {
    title: candidate.title,
    body: candidate.body,
    silent: !settings.sound
  }
  if (app.isPackaged) {
    options.icon = join(process.resourcesPath, 'icon.png')
  }
  const notification = new Notification(options)
  notification.on('click', () => {
    ritualWindow?.show()
    const event: OpenRitualEvent = {
      ritualId: candidate.ritualId,
      dateKey: candidate.dateKey,
      source: 'notification'
    }
    ritualWindow?.send(IPC.openRitual, event)
  })
  notification.on('close', () => liveNotifications.delete(notification))
  liveNotifications.add(notification)
  notification.show()
}

function deliverAlarm(candidate: ReminderCandidate): void {
  if (!candidate.alarmId) return
  const alarm = store.data.alarms.find((entry) => entry.id === candidate.alarmId)
  if (!alarm) return

  store.markAlarmFired(alarm.id, candidate.at)
  const settings = store.data.settings
  const payload: AlarmFiredEvent = {
    alarmId: alarm.id,
    label: alarm.label.trim() || 'Alarm',
    time: alarm.time,
    at: candidate.at.toISOString()
  }

  ritualWindow?.show()
  ritualWindow?.send(IPC.alarmFired, payload)
  tray?.update()
  ritualWindow?.send(IPC.snapshot, getSnapshot())

  if (!settings.notificationsEnabled || !Notification.isSupported()) return
  const options: NotificationConstructorOptions = {
    title: payload.label,
    body: `Alarm · ${formatTime12(alarm.time)}`,
    silent: !settings.sound,
    timeoutType: 'never'
  }
  if (app.isPackaged) {
    options.icon = join(process.resourcesPath, 'icon.png')
  }
  const notification = new Notification(options)
  notification.on('click', () => ritualWindow?.show())
  notification.on('close', () => liveNotifications.delete(notification))
  liveNotifications.add(notification)
  notification.show()
}

async function bootstrap(): Promise<void> {
  Menu.setApplicationMenu(null)

  store = new RitualStore(dataDir)
  try {
    store.load()
  } catch (error) {
    console.error('[main] Could not load Ritual data:', error)
    const { dialog } = await import('electron')
    dialog.showErrorBox(
      'Ritual could not open its data',
      `The data folder could not be read:\n${dataDir}\n\n${(error as Error).message}`
    )
    app.quit()
    return
  }

  if (isSmokeTest && store.data.rituals.length === 0) {
    store.setDemoData(buildDemoData())
  }

  const rendererFile = resolveRendererFile(__dirname)
  const rendererUrl = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL']
  const iconPath = app.isPackaged
    ? join(process.resourcesPath, 'icon.png')
    : join(app.getAppPath(), 'build/icon.png')

  registerIpc({
    store,
    getWindow,
    getSnapshot,
    publish
  })

  ritualWindow = new RitualWindow({
    preloadPath: join(__dirname, '../preload/index.js'),
    iconPath,
    rendererUrl,
    rendererFile,
    showOnReady: isSmokeTest ? true : !startHidden,
    getSettings: () => store.data.settings,
    onHidden: () => {
      if (hideNoticeShown) return
      hideNoticeShown = true
      tray?.notifyHidden()
    }
  })

  const win = ritualWindow.create()
  ritualWindow.setQuitting(isQuitting)
  applyPlatformSettings(store.data.settings)

  if (isSmokeTest) {
    win.webContents.once('did-finish-load', () => {
      const docsDir = process.env.RITUAL_DOCS_DIR?.trim() || join(process.cwd(), 'docs')
      void runSmokeTest({ window: win, store, publish, docsDir }).catch((error) => {
        console.error('[smoke] failed:', error)
        app.exit(1)
      })
    })
    return
  }

  tray = new RitualTray({
    iconPath: app.isPackaged
      ? join(process.resourcesPath, 'tray.png')
      : join(app.getAppPath(), 'build/tray.png'),
    getData: () => store.data,
    onOpen: () => ritualWindow.show(),
    onQuickAdd: () => {
      ritualWindow.show()
      ritualWindow.send(IPC.quickAdd)
    },
    onTogglePause: () => {
      store.updateSettings({ remindersPaused: !store.data.settings.remindersPaused })
      publish()
    },
    onQuit: () => {
      isQuitting = true
      ritualWindow.setQuitting(true)
      app.quit()
    }
  })
  tray.create()

  scheduler = new ReminderScheduler(() => store.data, deliverReminder)
  scheduler.start()

  powerMonitor.on('resume', () => scheduler?.refresh())
  powerMonitor.on('unlock-screen', () => scheduler?.refresh())
  nativeTheme.on('updated', () => {
    if (store.data.settings.theme === 'system') {
      ritualWindow.updateBackground('system')
    }
  })

  process.on('uncaughtException', (error) => {
    console.error('[main] Uncaught exception:', error)
  })
}

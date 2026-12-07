import { app, dialog, ipcMain, shell, type BrowserWindow, type OpenDialogOptions } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type {
  AppSnapshot,
  OnboardingInput,
  RitualInput,
  RitualPatch,
  SettingsPatch,
  SnoozeOption
} from '@shared/types'
import { todayKey } from '@shared/date'
import { IPC } from '@shared/ipc'
import type { RitualStore } from './store'

interface IpcDependencies {
  store: RitualStore
  getWindow: () => BrowserWindow | null
  getSnapshot: () => AppSnapshot
  publish: () => AppSnapshot
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
  }
  return 'Something went wrong.'
}

export function registerIpc(deps: IpcDependencies): void {
  const { store, getWindow, getSnapshot, publish } = deps

  const handle = <T extends unknown[]>(
    channel: string,
    handler: (...args: T) => Promise<unknown> | unknown
  ): void => {
    ipcMain.handle(channel, async (_event, ...args: T) => {
      try {
        return await handler(...args)
      } catch (error) {
        console.error(`[ipc] ${channel} failed:`, error)
        throw new Error(messageOf(error))
      }
    })
  }

  handle(IPC.getSnapshot, () => getSnapshot())

  handle(IPC.createRitual, (input: RitualInput) => {
    store.createRitual(input)
    return publish()
  })

  handle(IPC.updateRitual, (id: string, patch: RitualPatch) => {
    store.updateRitual(id, patch)
    return publish()
  })

  handle(IPC.duplicateRitual, (id: string) => {
    store.duplicateRitual(id)
    return publish()
  })

  handle(IPC.archiveRitual, (id: string, archived: boolean) => {
    store.archiveRitual(id, archived)
    return publish()
  })

  handle(IPC.deleteRitual, (id: string) => {
    store.deleteRitual(id)
    return publish()
  })

  handle(IPC.reorderRituals, (orderedIds: string[]) => {
    if (!Array.isArray(orderedIds)) throw new Error('The new order was not valid.')
    store.reorderRituals(orderedIds)
    return publish()
  })

  handle(IPC.toggleCompletion, (id: string, dateKey: string, completed: boolean) => {
    store.toggleCompletion(id, dateKey, completed)
    return publish()
  })

  handle(IPC.skipRitual, (id: string, dateKey: string, skipped: boolean) => {
    store.skipRitual(id, dateKey, skipped)
    return publish()
  })

  handle(IPC.snoozeRitual, (id: string, dateKey: string, option: SnoozeOption) => {
    store.snoozeRitual(id, dateKey, option)
    return publish()
  })

  handle(IPC.updateSettings, (patch: SettingsPatch) => {
    store.updateSettings(patch)
    return publish()
  })

  handle(IPC.completeOnboarding, (input: OnboardingInput) => {
    store.completeOnboarding(input)
    return publish()
  })

  handle(IPC.exportData, async () => {
    const win = getWindow()
    const defaultName = `ritual-backup-${todayKey()}.json`
    const result = win
      ? await dialog.showSaveDialog(win, {
          title: 'Export Ritual data',
          defaultPath: join(app.getPath('documents'), defaultName),
          filters: [{ name: 'Ritual backup', extensions: ['json'] }]
        })
      : await dialog.showSaveDialog({
          title: 'Export Ritual data',
          defaultPath: join(app.getPath('documents'), defaultName),
          filters: [{ name: 'Ritual backup', extensions: ['json'] }]
        })
    if (result.canceled || !result.filePath) return { canceled: true }
    writeFileSync(result.filePath, store.exportToText(), 'utf8')
    return { canceled: false, filePath: result.filePath }
  })

  handle(IPC.importData, async () => {
    const win = getWindow()
    const options: OpenDialogOptions = {
      title: 'Import Ritual data',
      properties: ['openFile'],
      filters: [{ name: 'Ritual backup', extensions: ['json'] }]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return { canceled: true }
    const filePath = result.filePaths[0] as string
    const text = readFileSync(filePath, 'utf8')
    store.importFromText(text)
    return { canceled: false, snapshot: publish(), filePath }
  })

  handle(IPC.resetData, () => {
    store.reset()
    return publish()
  })

  handle(IPC.revealDataFolder, async () => {
    const error = await shell.openPath(store.dataDir)
    if (error) throw new Error(error)
  })

  handle(IPC.windowMinimize, () => {
    getWindow()?.minimize()
  })

  handle(IPC.windowToggleMaximize, () => {
    const win = getWindow()
    if (!win) return false
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
    return win.isMaximized()
  })

  handle(IPC.windowClose, () => {
    getWindow()?.close()
  })

  handle(IPC.windowIsMaximized, () => getWindow()?.isMaximized() ?? false)
}

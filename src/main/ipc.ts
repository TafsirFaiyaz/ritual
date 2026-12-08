import {
  app,
  dialog,
  ipcMain,
  nativeImage,
  shell,
  type BrowserWindow,
  type NativeImage,
  type OpenDialogOptions
} from 'electron'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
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
} from '@shared/types'
import { todayKey } from '@shared/date'
import { IPC, type PickImageResult } from '@shared/ipc'
import { normalizeHttpUrl } from '@shared/library'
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

  handle(IPC.saveJournal, (input: JournalInput) => {
    store.saveJournal(input)
    return publish()
  })

  handle(IPC.deleteJournal, (dateKey: string) => {
    store.deleteJournal(dateKey)
    return publish()
  })

  handle(IPC.createLibraryItem, (input: LibraryItemInput) => {
    store.createLibraryItem(input)
    return publish()
  })

  handle(IPC.updateLibraryItem, (id: string, patch: LibraryItemPatch) => {
    store.updateLibraryItem(id, patch)
    return publish()
  })

  handle(IPC.deleteLibraryItem, (id: string) => {
    store.deleteLibraryItem(id)
    return publish()
  })

  handle(IPC.toggleLibraryPin, (id: string) => {
    store.toggleLibraryPin(id)
    return publish()
  })

  handle(IPC.createStashItem, (input: StashItemInput) => {
    store.createStashItem(input)
    return publish()
  })

  handle(IPC.updateStashItem, (id: string, patch: StashItemPatch) => {
    store.updateStashItem(id, patch)
    return publish()
  })

  handle(IPC.deleteStashItem, (id: string) => {
    store.deleteStashItem(id)
    return publish()
  })

  handle(IPC.markStashSeen, (id: string) => {
    store.markStashSeen(id)
    return publish()
  })

  handle(IPC.setStashBorrower, (id: string, borrower: string | null) => {
    store.setStashBorrower(id, borrower)
    return publish()
  })

  handle(IPC.createAlarm, (input: AlarmInput) => {
    store.createAlarm(input)
    return publish()
  })

  handle(IPC.updateAlarm, (id: string, patch: AlarmPatch) => {
    store.updateAlarm(id, patch)
    return publish()
  })

  handle(IPC.deleteAlarm, (id: string) => {
    store.deleteAlarm(id)
    return publish()
  })

  handle(IPC.toggleAlarm, (id: string, enabled: boolean) => {
    store.toggleAlarm(id, enabled)
    return publish()
  })

  handle(IPC.snoozeAlarm, (id: string, option: AlarmSnoozeOption) => {
    store.snoozeAlarm(id, option)
    return publish()
  })

  handle(IPC.pickImage, async (): Promise<PickImageResult> => {
    const win = getWindow()
    const options: OpenDialogOptions = {
      title: 'Choose a picture',
      properties: ['openFile'],
      filters: [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'] }
      ]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return { canceled: true }
    const filePath = result.filePaths[0] as string
    const stats = statSync(filePath)
    if (stats.size > 25 * 1024 * 1024) {
      throw new Error('That picture is larger than 25 MB. Choose a smaller one.')
    }
    const source = nativeImage.createFromPath(filePath)
    if (source.isEmpty()) throw new Error('That picture could not be read.')
    const size = source.getSize()
    if (size.width === 0 || size.height === 0) throw new Error('That picture is empty.')
    const maxEdge = 1600
    const scale = Math.min(1, maxEdge / Math.max(size.width, size.height))
    const resized =
      scale < 1
        ? source.resize({
            width: Math.max(1, Math.round(size.width * scale)),
            height: Math.max(1, Math.round(size.height * scale)),
            quality: 'good'
          })
        : source
    const encode = (candidate: NativeImage): { buffer: Buffer; mime: string } | null => {
      const png = candidate.toPNG()
      if (png.length <= 2_600_000) return { buffer: png, mime: 'png' }
      const jpeg = candidate.toJPEG(82)
      if (jpeg.length <= 3_000_000) return { buffer: jpeg, mime: 'jpeg' }
      return null
    }
    let encoded = encode(resized)
    if (!encoded) {
      const smaller = source.resize({
        width: Math.max(1, Math.round(size.width * Math.min(1, 1100 / Math.max(size.width, size.height)))),
        height: Math.max(1, Math.round(size.height * Math.min(1, 1100 / Math.max(size.width, size.height)))),
        quality: 'good'
      })
      encoded = encode(smaller)
    }
    if (!encoded) throw new Error('That picture is too detailed to store. Try a smaller one.')
    return {
      canceled: false,
      dataUrl: `data:image/${encoded.mime};base64,${encoded.buffer.toString('base64')}`,
      name: basename(filePath)
    }
  })

  handle(IPC.openExternal, async (url: string) => {
    const normalized = normalizeHttpUrl(String(url ?? ''))
    if (!normalized) throw new Error('That link is not a valid http or https address.')
    await shell.openExternal(normalized)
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

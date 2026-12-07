import { BrowserWindow, nativeTheme } from 'electron'
import { join } from 'node:path'
import type { Settings, ThemePreference } from '@shared/types'
import { IPC } from '@shared/ipc'

export function backgroundForTheme(theme: ThemePreference): string {
  const dark = theme === 'dark' || (theme === 'system' && nativeTheme.shouldUseDarkColors)
  return dark ? '#0F0E0D' : '#F4EFE6'
}

interface WindowOptions {
  preloadPath: string
  iconPath: string
  getSettings: () => Settings
  rendererUrl?: string
  rendererFile: string
  showOnReady?: boolean
  onHidden?: () => void
}

export class RitualWindow {
  window: BrowserWindow | null = null
  private quitting = false

  constructor(private readonly options: WindowOptions) {}

  create(): BrowserWindow {
    const settings = this.options.getSettings()
    const win = new BrowserWindow({
      width: 1080,
      height: 760,
      minWidth: 900,
      minHeight: 640,
      show: false,
      frame: false,
      title: 'Ritual',
      backgroundColor: backgroundForTheme(settings.theme),
      icon: this.options.iconPath,
      autoHideMenuBar: true,
      hasShadow: true,
      resizable: true,
      webPreferences: {
        preload: this.options.preloadPath,
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webSecurity: true,
        spellcheck: false
      }
    })
    this.window = win
    win.setMenuBarVisibility(false)

    win.on('ready-to-show', () => {
      if (this.options.showOnReady !== false) win.show()
    })

    win.on('maximize', () => {
      win.webContents.send(IPC.windowState, { maximized: true })
    })
    win.on('unmaximize', () => {
      win.webContents.send(IPC.windowState, { maximized: false })
    })

    win.on('minimize', () => {
      if (this.options.getSettings().minimizeToTray) {
        win.hide()
        this.options.onHidden?.()
      }
    })

    win.on('close', (event) => {
      if (!this.quitting && this.options.getSettings().closeToTray) {
        event.preventDefault()
        win.hide()
        this.options.onHidden?.()
      }
    })

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    const allowedPrefix = this.options.rendererUrl
      ? new URL(this.options.rendererUrl).origin
      : 'file://'
    win.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith(allowedPrefix)) event.preventDefault()
    })

    if (this.options.rendererUrl) {
      void win.loadURL(this.options.rendererUrl)
    } else {
      void win.loadFile(this.options.rendererFile)
    }

    return win
  }

  show(): void {
    if (!this.window || this.window.isDestroyed()) return
    if (this.window.isMinimized()) this.window.restore()
    this.window.show()
    this.window.focus()
  }

  send(channel: string, payload?: unknown): void {
    if (!this.window || this.window.isDestroyed()) return
    this.window.webContents.send(channel, payload)
  }

  updateBackground(theme: ThemePreference): void {
    this.window?.setBackgroundColor(backgroundForTheme(theme))
  }

  setQuitting(value: boolean): void {
    this.quitting = value
  }

  isMaximized(): boolean {
    return this.window?.isMaximized() ?? false
  }

  toggleMaximize(): boolean {
    if (!this.window) return false
    if (this.window.isMaximized()) this.window.unmaximize()
    else this.window.maximize()
    return this.window.isMaximized()
  }

  minimize(): void {
    this.window?.minimize()
  }

  close(): void {
    this.window?.close()
  }

  destroy(): void {
    if (this.window && !this.window.isDestroyed()) this.window.destroy()
    this.window = null
  }
}

export function resolveRendererFile(dirname: string): string {
  return join(dirname, '../renderer/index.html')
}

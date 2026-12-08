import { Menu, Tray, nativeImage } from 'electron'
import type { AppData } from '@shared/types'
import { buildDayView } from '@shared/today'
import { nextAlarm } from '@shared/alarms'
import { formatTime12 } from '@shared/date'

interface TrayOptions {
  iconPath: string
  getData: () => AppData
  onOpen: () => void
  onQuickAdd: () => void
  onTogglePause: () => void
  onQuit: () => void
}

export class RitualTray {
  private tray: Tray | null = null

  constructor(private readonly options: TrayOptions) {}

  create(): void {
    const image = nativeImage.createFromPath(this.options.iconPath)
    this.tray = new Tray(image)
    this.tray.on('click', () => this.options.onOpen())
    this.tray.on('double-click', () => this.options.onOpen())
    this.update()
  }

  update(): void {
    if (!this.tray) return
    const data = this.options.getData()
    const view = buildDayView(data.rituals, data.completions)
    const paused = data.settings.remindersPaused
    const alarm = nextAlarm(data.alarms, new Date())
    const progress = view.total === 0 ? 'a fresh page' : `${view.completed} of ${view.total} kept today`
    this.tray.setToolTip(
      `Ritual · ${progress}${alarm ? ` · next alarm ${formatTime12(alarm.alarm.time)}` : ''}${paused ? ' · reminders paused' : ''}`
    )
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open Ritual',
        click: () => this.options.onOpen()
      },
      {
        label: 'Quick add…',
        click: () => this.options.onQuickAdd()
      },
      { type: 'separator' },
      {
        label: view.total === 0 ? 'Today · a fresh page' : `Today · ${view.completed} of ${view.total} kept`,
        enabled: false
      },
      {
        label: alarm ? `Next alarm · ${formatTime12(alarm.alarm.time)}` : 'Alarms · nothing set',
        enabled: false
      },
      {
        label: 'Pause reminders',
        type: 'checkbox',
        checked: paused,
        click: () => this.options.onTogglePause()
      },
      { type: 'separator' },
      {
        label: 'Quit Ritual',
        click: () => this.options.onQuit()
      }
    ])
    this.tray.setContextMenu(menu)
  }

  destroy(): void {
    this.tray?.destroy()
    this.tray = null
  }

  notifyHidden(): void {
    try {
      this.tray?.displayBalloon({
        title: 'Ritual is still here',
        content: 'Reminders continue quietly while Ritual rests in the tray.',
        iconType: 'info'
      })
    } catch {
      // Balloon notifications are not available on every shell build.
    }
  }
}

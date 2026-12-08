import type { ReactNode } from 'react'
import {
  AppWindow,
  BellRing,
  Database,
  Download,
  FolderOpen,
  Info,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload
} from 'lucide-react'
import type { AccentChoice, ThemePreference } from '@shared/types'
import { useApp } from '../state/AppContext'
import { Segmented, Toggle } from '../components/Controls'
import { Mark } from '../components/Mark'

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string; icon: ReactNode }> = [
  { value: 'light', label: 'Light', icon: <Sun size={13} /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={13} /> },
  { value: 'system', label: 'System', icon: <Monitor size={13} /> }
]

const ACCENTS: Array<{ value: AccentChoice; label: string }> = [
  { value: 'vermilion', label: 'Vermilion' },
  { value: 'forest', label: 'Forest' },
  { value: 'ink', label: 'Ink' }
]

export function Settings() {
  const {
    snapshot,
    updateSettings,
    exportData,
    importData,
    resetData,
    revealDataFolder,
    requestConfirm
  } = useApp()
  if (!snapshot) return null

  const { settings } = snapshot
  const showLoginItem = snapshot.platform === 'win32' || snapshot.platform === 'darwin'

  const reset = async (): Promise<void> => {
    const confirmed = await requestConfirm({
      title: 'Start over?',
      body: 'This clears your rituals, journal, library, stash, alarms and history and returns to onboarding. A timestamped safety backup is kept in your data folder first.',
      confirmLabel: 'Reset everything',
      tone: 'danger'
    })
    if (confirmed) await resetData()
  }

  return (
    <div className="settings-screen">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">Make it yours</p>
          <h1 className="display screen-title">Settings</h1>
          <p className="screen-sub">
            A few quiet choices about how Ritual looks, reminds and remembers.
          </p>
        </div>
      </header>

      <section className="panel settings-panel" aria-label="Appearance">
        <header className="panel__head">
          <div>
            <h2 className="panel__title">Appearance</h2>
            <p className="panel__sub">Warm paper by day, deep ink by night.</p>
          </div>
          <span className="panel__icon" aria-hidden="true">
            <Palette size={15} strokeWidth={1.7} />
          </span>
        </header>

        <div className="settings-rows">
          <div className="setting-block">
            <div className="setting-row__copy">
              <span className="setting-row__title">Theme</span>
              <p className="setting-row__hint">Follow the system or choose one that suits the room.</p>
            </div>
            <Segmented
              value={settings.theme}
              onChange={(value) => void updateSettings({ theme: value })}
              options={THEME_OPTIONS}
              label="Theme"
              full
            />
          </div>

          <div className="setting-block">
            <div className="setting-row__copy">
              <span className="setting-row__title">Accent</span>
              <p className="setting-row__hint">The colour of checks, progress and small flourishes.</p>
            </div>
            <div className="accent-row" role="group" aria-label="Accent colour">
              {ACCENTS.map((accent) => (
                <button
                  key={accent.value}
                  type="button"
                  className="accent-choice"
                  data-accent-choice={accent.value}
                  aria-pressed={settings.accent === accent.value}
                  onClick={() => void updateSettings({ accent: accent.value })}
                >
                  <span className="accent-choice__dot" aria-hidden="true" />
                  {accent.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Reduce motion</span>
              <p className="setting-row__hint">Quiet the transitions and celebratory flourishes.</p>
            </div>
            <Toggle
              checked={settings.reduceMotion}
              onChange={(value) => void updateSettings({ reduceMotion: value })}
              label="Reduce motion"
            />
          </div>

          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Sound</span>
              <p className="setting-row__hint">A soft wooden tick when something is kept.</p>
            </div>
            <Toggle
              checked={settings.sound}
              onChange={(value) => void updateSettings({ sound: value })}
              label="Sound"
            />
          </div>
        </div>
      </section>

      <section className="panel settings-panel" aria-label="Reminders">
        <header className="panel__head">
          <div>
            <h2 className="panel__title">Reminders</h2>
            <p className="panel__sub">Nudges that arrive like a note, never a demand.</p>
          </div>
          <span className="panel__icon" aria-hidden="true">
            <BellRing size={15} strokeWidth={1.7} />
          </span>
        </header>

        <div className="settings-rows">
          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Desktop notifications</span>
              <p className="setting-row__hint">
                Gentle system notifications while Ritual is open or resting in the tray.
              </p>
            </div>
            <Toggle
              checked={settings.notificationsEnabled}
              onChange={(value) => void updateSettings({ notificationsEnabled: value })}
              label="Desktop notifications"
            />
          </div>

          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Daily digest</span>
              <p className="setting-row__hint">
                One summary nudge, only when something is still waiting.
              </p>
            </div>
            <input
              type="time"
              className="input input--time"
              value={settings.dailyDigestTime}
              onChange={(event) => void updateSettings({ dailyDigestTime: event.target.value })}
              aria-label="Daily digest time"
            />
          </div>

          <div className="setting-row setting-row--stack">
            <div className="setting-row__copy">
              <span className="setting-row__title">Quiet hours</span>
              <p className="setting-row__hint">
                Reminders during this window wait until it ends. Snoozes respect it too; alarms
                still ring.
              </p>
            </div>
            <div className="setting-row__control setting-row__control--stack">
              <Toggle
                checked={settings.quietHours.enabled}
                onChange={(value) =>
                  void updateSettings({ quietHours: { enabled: value } })
                }
                label="Quiet hours"
              />
              <div className={`time-range${settings.quietHours.enabled ? '' : ' time-range--off'}`}>
                <label className="time-field">
                  <span>From</span>
                  <input
                    type="time"
                    className="input input--time"
                    value={settings.quietHours.start}
                    disabled={!settings.quietHours.enabled}
                    onChange={(event) =>
                      void updateSettings({ quietHours: { start: event.target.value } })
                    }
                  />
                </label>
                <label className="time-field">
                  <span>To</span>
                  <input
                    type="time"
                    className="input input--time"
                    value={settings.quietHours.end}
                    disabled={!settings.quietHours.enabled}
                    onChange={(event) =>
                      void updateSettings({ quietHours: { end: event.target.value } })
                    }
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Pause all reminders</span>
              <p className="setting-row__hint">
                The list stays; nothing nudges. Alarms still ring — they are a promise, not a nudge.
              </p>
            </div>
            <Toggle
              checked={settings.remindersPaused}
              onChange={(value) => void updateSettings({ remindersPaused: value })}
              label="Pause all reminders"
            />
          </div>
        </div>
      </section>

      <section className="panel settings-panel" aria-label="Application">
        <header className="panel__head">
          <div>
            <h2 className="panel__title">Application</h2>
            <p className="panel__sub">How Ritual behaves when you step away.</p>
          </div>
          <span className="panel__icon" aria-hidden="true">
            <AppWindow size={15} strokeWidth={1.7} />
          </span>
        </header>

        <div className="settings-rows">
          {showLoginItem && (
            <div className="setting-row">
              <div className="setting-row__copy">
                <span className="setting-row__title">Launch at login</span>
                <p className="setting-row__hint">Start quietly in the tray when you sign in.</p>
              </div>
              <Toggle
                checked={settings.launchAtLogin}
                onChange={(value) => void updateSettings({ launchAtLogin: value })}
                label="Launch at login"
              />
            </div>
          )}

          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Minimize to tray</span>
              <p className="setting-row__hint">Keep reminders running without a window in the way.</p>
            </div>
            <Toggle
              checked={settings.minimizeToTray}
              onChange={(value) => void updateSettings({ minimizeToTray: value })}
              label="Minimize to tray"
            />
          </div>

          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Close to tray</span>
              <p className="setting-row__hint">
                Closing the window leaves Ritual resting in the tray. Quit from the tray menu.
              </p>
            </div>
            <Toggle
              checked={settings.closeToTray}
              onChange={(value) => void updateSettings({ closeToTray: value })}
              label="Close to tray"
            />
          </div>
        </div>
      </section>

      <section className="panel settings-panel" aria-label="Data">
        <header className="panel__head">
          <div>
            <h2 className="panel__title">Your data</h2>
            <p className="panel__sub">Local JSON, written atomically, with a backup beside it.</p>
          </div>
          <span className="panel__icon" aria-hidden="true">
            <Database size={15} strokeWidth={1.7} />
          </span>
        </header>

        <div className="settings-rows">
          <div className="setting-block">
            <div className="setting-row__copy">
              <span className="setting-row__title">Location</span>
              <p className="setting-row__hint">
                Everything lives here. Nothing is sent anywhere.
              </p>
            </div>
            <div className="data-location">
              <code className="data-path" title={snapshot.dataDir}>
                {snapshot.dataDir}
              </code>
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => void revealDataFolder()}
              >
                <FolderOpen size={13} strokeWidth={1.8} />
                Reveal
              </button>
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Backup and restore</span>
              <p className="setting-row__hint">
                Export a readable JSON file, or import one. A safety backup is made before
                anything is replaced.
              </p>
            </div>
            <div className="setting-row__control setting-row__control--row">
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => void exportData()}>
                <Download size={13} strokeWidth={1.8} />
                Export
              </button>
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => void importData()}>
                <Upload size={13} strokeWidth={1.8} />
                Import
              </button>
            </div>
          </div>

          <div className="setting-row setting-row--danger">
            <div className="setting-row__copy">
              <span className="setting-row__title">Reset Ritual</span>
              <p className="setting-row__hint">
                Clear everything and begin again. Your current data is backed up first.
              </p>
            </div>
            <button type="button" className="btn btn--danger btn--sm" onClick={() => void reset()}>
              <RotateCcw size={13} strokeWidth={1.8} />
              Reset…
            </button>
          </div>
        </div>
      </section>

      <section className="about-card" aria-label="About Ritual">
        <Mark size={38} />
        <div className="about-card__copy">
          <p className="about-card__title">
            Ritual <span>v{snapshot.appVersion}</span>
          </p>
          <p className="about-card__text">
            A quiet checklist for the days you want to keep. Local-first, no account, no cloud.
          </p>
          <p className="about-card__meta">
            <ShieldCheck size={12} strokeWidth={1.8} />
            Data stays on this device · schema v{settings.schemaVersion}
          </p>
        </div>
        <span className="about-card__icon" aria-hidden="true">
          <Info size={15} strokeWidth={1.7} />
        </span>
      </section>
    </div>
  )
}

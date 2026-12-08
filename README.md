# Ritual

**A quieter way to keep your promises.**

Ritual is a local-first daily checklist and gentle reminder app for Windows. It is built for the small things you want to keep doing — a morning stretch, an evening page, a weekly review — and it tries to encourage you without turning your day into a scoreboard.

Warm paper, deep ink, a little motion. Everything lives on your machine.

![Today in light mode](docs/today-light-1280.png)

## Contents

- [What it does](#what-it-does)
- [Screens](#screens)
- [Getting started](#getting-started)
- [Reminder behaviour](#reminder-behaviour)
- [Alarm behaviour](#alarm-behaviour)
- [Where your data lives](#where-your-data-lives)
- [Design and architecture](#design-and-architecture)
- [Scripts](#scripts)
- [Limitations](#limitations)
- [License](#license)

## What it does

- **Today** — the rituals scheduled for the current day, grouped into morning, afternoon, evening and anytime sections. Complete, skip, or add something on the spot. A progress ring and streak sit quietly at the top.
- **Rituals** — every ritual you have made, in one place. Reorder by dragging, edit details, archive what no longer fits, restore it later, or delete it for good.
- **Journal** — one page per day, with an optional title, a mood, and a few honest lines. Autosaves as you write, steps back through past days, and keeps a short list of recent pages.
- **Library** — a shelf for links, notes and pictures. Save a website, a passage, a recipe or an image, add a line about why it matters, pin the important ones, and search the whole collection.
- **Stash** — a searchable memory of where the rarely used things live. Record the passport, spare keys, tent poles or the one HDMI cable with a place, a container, a photo and a note, then search “where is…?”. Mark something as found to refresh its last-seen date, or note who borrowed it and since when.
- **Alarms** — a proper clock for the moments that cannot slip. Set a one-off alarm or repeat it on chosen days, silence or snooze it when it rings, and add a quick reminder for 10, 20, 30 or 60 minutes from now.
- **History** — a 30-day rhythm heatmap, current and longest streaks, perfect days, completion rate, and a per-ritual streak list. History survives archiving and deleting.
- **Reminders** — per-ritual reminder times, an optional daily digest, snooze for 10 minutes, an hour, or tomorrow, quiet hours, and a pause switch. Reminders arrive as native Windows notifications plus an in-app prompt.
- **Two moods** — light and dark themes, a system-following mode, and three accents (vermilion, forest, ink). Reduced motion and a soft completion tick are available.
- **Local-first** — no account, no network calls, no telemetry. Your data — including journal pages and library pictures — is a JSON file that you can export, inspect, and import.
- **Built to last** — atomic writes, a rolling `.bak` copy, schema validation, versioned migrations, corrupt-file quarantine, and a safety backup before importing or resetting.
- **At home on Windows** — tray menu, launch at login, minimize or close to tray, single-instance behaviour, and a frameless custom title bar.

## Screens

| Light | Dark |
| --- | --- |
| ![Today, light](docs/today-light-1280.png) | ![Today, dark](docs/today-dark-1280.png) |
| ![Rituals, light](docs/rituals-light-1280.png) | ![Rituals, dark](docs/rituals-dark-900.png) |
| ![Journal, light](docs/journal-light-1280.png) | ![Journal, dark](docs/journal-dark-900.png) |
| ![Library, light](docs/library-light-1280.png) | ![Library, dark](docs/library-dark-900.png) |
| ![Stash, light](docs/stash-light-1280.png) | ![Stash, dark](docs/stash-dark-900.png) |
| ![Alarms, light](docs/alarms-light-1280.png) | ![Alarms, dark](docs/alarms-dark-900.png) |
| ![History, light](docs/history-light-1280.png) | ![History, dark](docs/history-dark-900.png) |
| ![Settings, light](docs/settings-light-1280.png) | ![Settings, dark](docs/settings-dark-900.png) |

The onboarding flow:

![Onboarding](docs/onboarding-light-1280.png)

## Getting started

### Install

Download the latest **NSIS installer** from [Releases](https://github.com/TafsirFaiyaz/ritual/releases). The installer is per-user and lets you choose an install directory; it does not require administrator rights. A **portable** executable is published alongside it if you prefer not to install anything.

The builds are not code-signed, so Windows SmartScreen may ask you to confirm the publisher before the first launch. Choose **More info → Run anyway** if you trust the download.

Requires Windows 10 or 11, x64.

### Develop

```bash
git clone https://github.com/TafsirFaiyaz/ritual.git
cd ritual
npm install
npm run dev
```

Node.js 20 or newer is recommended.

```bash
npm run typecheck   # TypeScript, strict, main + renderer
npm test            # Vitest domain and persistence tests
npm run build       # typecheck + production bundles
npm run smoke       # builds, captures docs/ screenshots, checks layout
npm run dist        # NSIS installer + portable exe in release/
```

The smoke run uses a temporary data directory seeded with demo content, so it never touches your real rituals and the screenshots contain no personal data. It fails the run on horizontal overflow, console errors, or page errors.

## Reminder behaviour

Ritual schedules reminders in the main process, not in the renderer:

- A ritual fires at its own reminder time on days it is scheduled. An optional daily digest fires once at the time you choose.
- The scheduler recomputes on a 30-second tick and arms a timer for the next reminder. It also refreshes after edits, on resume from sleep, and on unlock.
- Reminders have a 90-second grace window, so a brief sleep or a busy moment does not lose them. Each reminder is delivered once per occurrence.
- **Quiet hours** suppress reminders inside the window. A reminder that would land in quiet hours is moved to the end of the window rather than dropped.
- **Snooze** offers 10 minutes, one hour, or tomorrow at the ritual's reminder time. Snoozed times also respect quiet hours.
- Reminders are only delivered while Ritual is running. Minimizing or closing to the tray keeps the app alive; quitting stops reminders.
- Windows Focus Assist / Do Not Disturb can silence native notifications. Ritual still shows its in-app prompt when the window is open.
- If a reminder has no custom note, the notification uses a short line based on its time of day.

## Alarm behaviour

Alarms are deliberately louder than reminders:

- An alarm rings at its exact time. One-off alarms ring once; repeating alarms return on the days you chose.
- **Quick reminders** create a one-off alarm 10, 20, 30 or 60 minutes from now, rounded up to the next whole minute so it never rings early.
- Alarms ignore quiet hours and the reminder pause switch. They are a promise to be interrupted, not a nudge.
- A ringing alarm opens the app and shows a full-screen prompt with a chime. **Snooze** offers 5, 10 or 20 minutes; **Stop alarm** dismisses it.
- A snooze is temporary: the alarm keeps its original schedule and rings again at the snoozed time.
- The scheduler uses the same 90-second grace window as reminders, so a brief sleep or a closed window does not lose a just-due alarm.
- Alarms are only delivered while Ritual is running. Minimizing or closing to the tray keeps the app alive; quitting stops them.

## Where your data lives

Ritual stores everything in one JSON file under your Windows application-data folder:

```text
%APPDATA%\Ritual\data.json
```

Alongside it you may find:

- `data.json.bak` — the previous good copy, written atomically with each save.
- `data.pre-import-*.json`, `data.pre-reset-*.json` — safety copies made before an import or reset.
- `data.pre-migration-v*.json` — a copy taken before applying a schema migration.
- `data.corrupt-*.json` — quarantined files if a read failed.

Use **Settings → Your data → Export** to write a portable JSON backup, and **Import** to restore one. Import validates the file and refuses incompatible or malformed data. **Reset** clears rituals, journal pages, library keepsakes, stash items, alarms and history, and returns to onboarding, after making a safety copy.

Archived and deleted rituals leave a tombstone so past days in History still make sense; deleting a ritual does not rewrite your history.

Library pictures are resized and re-encoded when you attach them, then stored as self-contained data URLs inside `data.json`. That keeps exports and backups in a single file, at the cost of a larger JSON file. Very large images are resized to a sensible edge length and refused if they cannot fit comfortably.

## Design and architecture

- Electron 33 with `contextIsolation`, `sandbox`, and no Node access in the renderer.
- React 19 and TypeScript in strict mode, built with electron-vite.
- Handwritten CSS with custom properties; Fraunces and Geist are bundled through `@fontsource`, so the app works offline.
- `motion` for restrained enter/exit and reorder animation, with a reduced-motion path.
- Main process owns the store, scheduling, tray, notifications, login item, and file dialogs. The preload exposes a small typed IPC bridge; the renderer only calls that bridge.
- Domain logic — recurrence, today's list, streaks, reminder candidates, quiet hours, snooze, alarm schedules, journal helpers, link normalisation and stash search — lives in `src/shared` and is unit tested without Electron.

```text
src/
  main/       Electron lifecycle, store, scheduler, tray, IPC, smoke harness
  preload/    Typed bridge between main and renderer
  renderer/   React app, screens, components, styles
  shared/     Domain types and pure logic used by both sides
tests/        Vitest suites for recurrence, streaks, reminders, alarms, stash, persistence
docs/         Smoke-test screenshots and report
build/        Generated icons and installer resources
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Electron with hot reload |
| `npm run typecheck` | Strict TypeScript checks for both targets |
| `npm test` | Run the Vitest suites once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run build` | Typecheck and produce production bundles |
| `npm run smoke` | Build, capture screenshots, verify layout and console |
| `npm run dist` | Build the NSIS installer and portable executable |
| `npm run icons` | Regenerate `build/` icons from the SVG mark |

## Limitations

Ritual is deliberately small and offline:

- Windows only. There is no macOS, Linux, mobile, or web build.
- No cloud sync, accounts, or multi-device support. Moving data means exporting and importing the JSON file.
- Journal pages, library keepsakes, stash items and alarms are local to this device and are deleted for good when removed; only the pre-reset/pre-import safety copies can bring them back.
- Library and stash pictures live inside the JSON data file. A large collection of photos will make the file and each save bigger; exports include the pictures.
- Reminders and alarms require the app to be running (including in the tray). Windows must be awake; sleep delays delivery.
- Notifications depend on Windows notification settings and Focus Assist. Alarms still ring in the app when native notifications are silenced.
- The UI is English-only and the date keys follow the local system date.
- Installers are unsigned, so SmartScreen warnings are expected.
- Reminder and alarm times are minute-granular; sub-minute precision is not supported.

## License

[MIT](LICENSE) © 2026 Tafsir Ahmed Faiyaz

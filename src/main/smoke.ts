import { app, type BrowserWindow } from 'electron'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AppSnapshot } from '@shared/types'
import { IPC } from '@shared/ipc'
import type { RitualStore } from './store'

interface SmokeOptions {
  window: BrowserWindow
  store: RitualStore
  publish: () => AppSnapshot
  docsDir: string
}

interface Shot {
  name: string
  route:
    | 'today'
    | 'rituals'
    | 'journal'
    | 'library'
    | 'stash'
    | 'alarms'
    | 'history'
    | 'settings'
    | 'onboarding'
  theme: 'light' | 'dark'
  width: number
}

const ROUTES: Shot['route'][] = [
  'today',
  'rituals',
  'journal',
  'library',
  'stash',
  'alarms',
  'history',
  'settings',
  'onboarding'
]
const THEMES: Shot['theme'][] = ['light', 'dark']
const WIDTHS: number[] = [1280, 900]

const SHOTS: Shot[] = ROUTES.flatMap((route) =>
  THEMES.flatMap((theme) =>
    WIDTHS.map((width) => ({ name: `${route}-${theme}-${width}`, route, theme, width }))
  )
)

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

interface PageMetrics {
  innerWidth: number
  scrollWidth: number
  bodyScrollWidth: number
  title: string
}

export async function runSmokeTest(options: SmokeOptions): Promise<void> {
  const { window, store, publish, docsDir } = options
  mkdirSync(docsDir, { recursive: true })
  const consoleErrors: string[] = []
  const pageErrors: string[] = []

  window.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (level >= 3) {
      consoleErrors.push(`${message} (${sourceId}:${line})`)
    }
  })
  window.webContents.on('render-process-gone', (_event, details) => {
    pageErrors.push(`Renderer exited: ${details.reason}`)
  })

  window.show()
  await wait(1800)

  const results: Array<{
    name: string
    route: string
    theme: string
    width: number
    overflow: boolean
    metrics: PageMetrics
  }> = []

  for (const shot of SHOTS) {
    const onboarding = shot.route === 'onboarding'
    if (onboarding) {
      store.updateSettings({ theme: shot.theme, onboardingComplete: false })
      publish()
    } else {
      if (!store.data.settings.onboardingComplete) {
        store.updateSettings({ onboardingComplete: true })
      }
      store.updateSettings({ theme: shot.theme })
      publish()
    }

    window.setSize(shot.width, 760)
    window.webContents.send(IPC.smokeConfigure, { route: shot.route })
    await wait(900)
    try {
      await window.webContents.executeJavaScript('document.fonts.ready.then(() => true)')
    } catch {
      // Font ready is best effort in the smoke harness.
    }
    await wait(650)

    const metrics = (await window.webContents.executeJavaScript(`({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      title: document.title
    })`)) as PageMetrics
    const overflow =
      metrics.scrollWidth > metrics.innerWidth + 1 || metrics.bodyScrollWidth > metrics.innerWidth + 1
    const image = await window.webContents.capturePage()
    writeFileSync(join(docsDir, `${shot.name}.png`), image.toPNG())
    results.push({
      name: shot.name,
      route: shot.route,
      theme: shot.theme,
      width: shot.width,
      overflow,
      metrics
    })
    console.log(`[smoke] captured ${shot.name} (${shot.width}px, ${shot.theme})`)
    if (onboarding) {
      store.updateSettings({ onboardingComplete: true })
      publish()
    }
  }

  store.updateSettings({ theme: 'light' })
  publish()
  window.webContents.send(IPC.smokeConfigure, { route: 'today' })
  await wait(300)

  const ok = consoleErrors.length === 0 && pageErrors.length === 0 && results.every((r) => !r.overflow)
  const report = {
    generatedAt: new Date().toISOString(),
    appVersion: app.getVersion(),
    platform: process.platform,
    widthSamples: [900, 1280],
    ok,
    shots: results,
    consoleErrors,
    pageErrors
  }
  writeFileSync(join(docsDir, 'smoke-report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(`[smoke] report written to ${join(docsDir, 'smoke-report.json')} — ok=${ok}`)
  if (!ok) {
    console.error('[smoke] console errors:', consoleErrors)
    console.error('[smoke] page errors:', pageErrors)
    console.error('[smoke] overflow:', results.filter((r) => r.overflow))
  }
  await wait(250)
  app.exit(ok ? 0 : 1)
}

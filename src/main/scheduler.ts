import type { AppData, ReminderCandidate } from '@shared/types'
import { collectAlarmCandidates } from '@shared/alarms'
import {
  REMINDER_GRACE_MS,
  collectReminderCandidates,
  dueReminders,
  nextReminder
} from '@shared/reminders'

const TICK_MS = 30_000
const MAX_SENT_KEYS = 2_000

export class ReminderScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null
  private ticker: ReturnType<typeof setInterval> | null = null
  private running = false
  private sent = new Set<string>()

  constructor(
    private readonly getData: () => AppData,
    private readonly onFire: (candidate: ReminderCandidate) => void
  ) {}

  start(): void {
    if (this.running) return
    this.running = true
    this.refresh()
    this.ticker = setInterval(() => this.refresh(), TICK_MS)
  }

  stop(): void {
    this.running = false
    if (this.timer) clearTimeout(this.timer)
    if (this.ticker) clearInterval(this.ticker)
    this.timer = null
    this.ticker = null
  }

  /** Recompute from the current data. Called after every relevant change. */
  refresh(): void {
    if (!this.running) return
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    const now = new Date()
    const data = this.getData()
    const candidates = [
      ...collectReminderCandidates(data, now),
      ...collectAlarmCandidates(data, now)
    ].sort((a, b) => a.at.getTime() - b.at.getTime())
    const due = dueReminders(candidates, now, REMINDER_GRACE_MS, 750).filter(
      (candidate) => !this.sent.has(candidate.key)
    )
    for (const candidate of due) {
      this.sent.add(candidate.key)
      try {
        this.onFire(candidate)
      } catch (error) {
        console.error('[scheduler] Could not deliver reminder:', error)
      }
    }
    if (this.sent.size > MAX_SENT_KEYS) {
      this.sent = new Set([...this.sent].slice(-MAX_SENT_KEYS / 2))
    }

    const future = nextReminder(
      candidates.filter((candidate) => !this.sent.has(candidate.key) && candidate.at.getTime() > now.getTime()),
      now
    )
    if (future) {
      const delay = Math.max(250, Math.min(future.at.getTime() - now.getTime(), 2_147_000_000))
      this.timer = setTimeout(() => this.refresh(), delay)
    }
  }
}

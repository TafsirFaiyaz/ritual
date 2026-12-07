import { AnimatePresence, motion } from 'motion/react'
import { BellRing, Clock3, X } from 'lucide-react'
import { useApp } from '../state/AppContext'

export function ReminderToast({ onCreate }: { onCreate: (ritualId: string | null) => void }) {
  const { reminder, dismissReminder, snoozeRitual, notify } = useApp()

  const snooze = async (): Promise<void> => {
    if (!reminder?.ritualId) return
    await snoozeRitual(reminder.ritualId, reminder.dateKey, '10m')
    notify('Snoozed for ten minutes.', 'success')
    dismissReminder()
  }

  return (
    <div className="reminder-layer">
      <AnimatePresence>
        {reminder && (
          <motion.div
            key={`${reminder.at}-${reminder.title}`}
            className="reminder-toast"
            role="status"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="reminder-toast__head">
              <span className="reminder-toast__icon" aria-hidden="true">
                <BellRing size={15} strokeWidth={1.8} />
              </span>
              <span className="eyebrow">
                {reminder.kind === 'digest' ? 'Daily digest' : reminder.kind === 'snooze' ? 'Snoozed' : 'A gentle nudge'}
              </span>
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                onClick={dismissReminder}
                aria-label="Dismiss reminder"
              >
                <X size={14} strokeWidth={1.8} />
              </button>
            </div>
            <p className="reminder-toast__title">{reminder.title}</p>
            <p className="reminder-toast__body">{reminder.body}</p>
            <div className="reminder-toast__actions">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  onCreate(reminder.ritualId)
                  dismissReminder()
                }}
              >
                {reminder.ritualId ? 'Open ritual' : 'Open today'}
              </button>
              {reminder.ritualId && (
                <button
                  type="button"
                  className="btn btn--quiet btn--sm"
                  onClick={() => void snooze()}
                >
                  <Clock3 size={12} strokeWidth={1.9} />
                  Snooze 10 min
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

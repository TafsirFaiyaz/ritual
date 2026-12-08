import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlarmClock, BellOff, BellRing, Clock3 } from 'lucide-react'
import type { AlarmSnoozeOption } from '@shared/types'
import { formatTime12 } from '@shared/date'
import { useApp } from '../state/AppContext'
import { playAlarmChime } from '../lib/sound'
import { useFocusTrap } from '../lib/useFocusTrap'

const SNOOZE_OPTIONS: Array<{ value: AlarmSnoozeOption; label: string }> = [
  { value: '5m', label: '5 min' },
  { value: '10m', label: '10 min' },
  { value: '20m', label: '20 min' }
]

export function AlarmRing() {
  const { alarm, snapshot, snoozeAlarm, dismissAlarm, notify } = useApp()
  const sound = snapshot?.settings.sound ?? true
  const ref = useFocusTrap<HTMLDivElement>(Boolean(alarm), dismissAlarm)

  useEffect(() => {
    if (!alarm) return
    playAlarmChime(sound)
    const timer = window.setInterval(() => playAlarmChime(sound), 15_000)
    return () => window.clearInterval(timer)
  }, [alarm?.at, alarm?.alarmId, sound])

  const snooze = async (option: AlarmSnoozeOption): Promise<void> => {
    if (!alarm) return
    await snoozeAlarm(alarm.alarmId, option)
    notify(
      `Snoozed for ${option === '5m' ? 'five' : option === '10m' ? 'ten' : 'twenty'} minutes.`,
      'success'
    )
    dismissAlarm()
  }

  return (
    <AnimatePresence>
      {alarm && (
        <motion.div
          className="alarm-ring-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            ref={ref}
            className="alarm-ring"
            role="alertdialog"
            aria-modal="true"
            aria-label={`${alarm.label} alarm ringing`}
            tabIndex={-1}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="alarm-ring__glow" aria-hidden="true" />
            <span className="alarm-ring__mark" aria-hidden="true">
              <motion.span
                animate={{ rotate: [0, -8, 8, -6, 6, 0] }}
                transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 1.4 }}
              >
                <AlarmClock size={30} strokeWidth={1.5} />
              </motion.span>
            </span>
            <p className="eyebrow">
              <BellRing size={11} strokeWidth={2.1} aria-hidden="true" />
              Alarm
            </p>
            <p className="alarm-ring__time">{formatTime12(alarm.time)}</p>
            <h2 className="alarm-ring__title">{alarm.label.trim() || 'Alarm'}</h2>
            <p className="alarm-ring__body">
              It is time. Snooze if you need a little longer, or stop it and begin.
            </p>

            <div className="alarm-ring__snooze" role="group" aria-label="Snooze alarm">
              {SNOOZE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="alarm-ring__snooze-btn"
                  onClick={() => void snooze(option.value)}
                >
                  <Clock3 size={13} strokeWidth={1.9} aria-hidden="true" />
                  Snooze {option.label}
                </button>
              ))}
            </div>

            <button type="button" className="btn btn--primary btn--lg alarm-ring__stop" onClick={dismissAlarm}>
              <BellOff size={15} strokeWidth={2} />
              Stop alarm
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

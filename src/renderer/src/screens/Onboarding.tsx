import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  Coffee,
  History as HistoryIcon,
  Monitor,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Target
} from 'lucide-react'
import { STARTER_PACKS } from '@shared/packs'
import type { AccentChoice, PackId, ThemePreference } from '@shared/types'
import { useApp } from '../state/AppContext'
import { Mark } from '../components/Mark'
import { Segmented } from '../components/Controls'

const PACK_ICONS: Record<PackId, typeof Coffee> = {
  morning: Coffee,
  'deep-work': Target,
  'wind-down': Moon,
  custom: Sparkles
}

const ACCENTS: Array<{ value: AccentChoice; label: string }> = [
  { value: 'vermilion', label: 'Vermilion' },
  { value: 'forest', label: 'Forest' },
  { value: 'ink', label: 'Ink' }
]

export function Onboarding({ onFinished }: { onFinished: () => void }) {
  const { completeOnboarding } = useApp()
  const [step, setStep] = useState(0)
  const [packs, setPacks] = useState<PackId[]>(['morning', 'wind-down'])
  const [dailyDigestTime, setDailyDigestTime] = useState('08:00')
  const [theme, setTheme] = useState<ThemePreference>('light')
  const [accent, setAccent] = useState<AccentChoice>('vermilion')
  const [busy, setBusy] = useState(false)

  const selectedRitualCount = packs.reduce((sum, id) => {
    const pack = STARTER_PACKS.find((entry) => entry.id === id)
    return sum + (pack?.rituals.length ?? 0)
  }, 0)

  const togglePack = (id: PackId): void => {
    setPacks((current) => {
      if (id === 'custom') return current.includes('custom') ? [] : ['custom']
      const withoutCustom = current.filter((value) => value !== 'custom')
      return withoutCustom.includes(id)
        ? withoutCustom.filter((value) => value !== id)
        : [...withoutCustom, id]
    })
  }

  const finish = async (): Promise<void> => {
    setBusy(true)
    try {
      await completeOnboarding({ packs, dailyDigestTime, theme, accent })
      onFinished()
    } catch {
      setBusy(false)
    }
  }

  return (
    <div className="onboarding">
      <div className="onboarding__panel">
        <header className="onboarding__top">
          <span className="onboarding__wordmark">
            <Mark size={22} />
            Ritual
          </span>
          <span className="onboarding__step">Step {step + 1} of 3</span>
        </header>

        <div className="onboarding__viewport">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              className="onboarding__body"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              {step === 0 && (
                <div className="welcome">
                  <div className="welcome__copy">
                    <p className="eyebrow">A quieter checklist</p>
                    <h1 className="display welcome__title">
                      Keep the small
                      <br />
                      things.
                    </h1>
                    <p className="welcome__lede">
                      Ritual is a calm place for the daily things you would like to keep.
                      No scores to chase. No account to make. Just a short list and a gentle
                      nudge, when you ask for one.
                    </p>
                    <ul className="welcome__points">
                      <li>
                        <span>
                          <ShieldCheck size={15} strokeWidth={1.8} />
                        </span>
                        <div>
                          <strong>Entirely local</strong>
                          <p>Your rituals, journal and library live in one file on this computer. Nothing leaves it.</p>
                        </div>
                      </li>
                      <li>
                        <span>
                          <BellRing size={15} strokeWidth={1.8} />
                        </span>
                        <div>
                          <strong>Gentle reminders</strong>
                          <p>Quiet hours, snoozes, and a daily digest you control.</p>
                        </div>
                      </li>
                      <li>
                        <span>
                          <HistoryIcon size={15} strokeWidth={1.8} />
                        </span>
                        <div>
                          <strong>History that forgives</strong>
                          <p>Missed days pause a streak. They do not erase it.</p>
                        </div>
                      </li>
                    </ul>
                  </div>

                  <div className="welcome__preview" aria-hidden="true">
                    <div className="preview-card">
                      <div className="preview-card__head">
                        <span className="eyebrow">Today</span>
                        <span className="preview-card__ring">
                          <svg viewBox="0 0 44 44" width="44" height="44">
                            <circle cx="22" cy="22" r="18" fill="none" stroke="var(--ring-track)" strokeWidth="3.5" />
                            <circle
                              cx="22"
                              cy="22"
                              r="18"
                              fill="none"
                              stroke="var(--accent)"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                              strokeDasharray="113"
                              strokeDashoffset="38"
                              transform="rotate(-90 22 22)"
                            />
                          </svg>
                          <span>2/3</span>
                        </span>
                      </div>
                      <p className="preview-card__title">Good morning.</p>
                      <p className="preview-card__sub">A quiet start. Begin wherever you like.</p>
                      <ul className="preview-list">
                        <li data-done="true">
                          <span className="preview-check">
                            <Check size={10} strokeWidth={2.6} />
                          </span>
                          <span>Glass of water</span>
                        </li>
                        <li data-done="true">
                          <span className="preview-check">
                            <Check size={10} strokeWidth={2.6} />
                          </span>
                          <span>Stretch for five minutes</span>
                        </li>
                        <li>
                          <span className="preview-check" />
                          <span>Three lines in a notebook</span>
                        </li>
                      </ul>
                      <div className="preview-card__foot">
                        <span />
                        <span>Morning · 2 of 3</span>
                      </div>
                    </div>
                    <div className="preview-note">
                      <Sparkles size={13} strokeWidth={1.8} />
                      Made for keeping, not perfecting.
                    </div>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="choose">
                  <div className="choose__head">
                    <p className="eyebrow">Step two</p>
                    <h1 className="display choose__title">Choose a starting shape.</h1>
                    <p className="choose__lede">
                      Pick the rituals that feel close to the days you want. You can edit,
                      remove or add more at any time.
                    </p>
                  </div>

                  <div className="pack-grid" role="group" aria-label="Starter packs">
                    {STARTER_PACKS.map((pack) => {
                      const Icon = PACK_ICONS[pack.id]
                      const selected = packs.includes(pack.id)
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          className="pack-card"
                          aria-pressed={selected}
                          onClick={() => togglePack(pack.id)}
                        >
                          <span className="pack-card__top">
                            <span className="pack-card__icon">
                              <Icon size={17} strokeWidth={1.7} />
                            </span>
                            <span className={`pack-card__check${selected ? ' is-on' : ''}`}>
                              {selected && <Check size={11} strokeWidth={2.6} />}
                            </span>
                          </span>
                          <span className="pack-card__eyebrow">{pack.eyebrow}</span>
                          <span className="pack-card__name">{pack.name}</span>
                          <span className="pack-card__desc">{pack.description}</span>
                          <span className="pack-card__count">
                            {pack.rituals.length === 0
                              ? 'An empty page'
                              : `${pack.rituals.length} rituals`}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <p className="choose__summary">
                    {selectedRitualCount === 0
                      ? 'Starting from scratch. You can add your first ritual right after.'
                      : `${selectedRitualCount} ${
                          selectedRitualCount === 1 ? 'ritual' : 'rituals'
                        } will be waiting for you.`}
                  </p>
                </div>
              )}

              {step === 2 && (
                <div className="finish">
                  <div className="finish__copy">
                    <p className="eyebrow">Last step</p>
                    <h1 className="display finish__title">Make it yours.</h1>
                    <p className="finish__lede">
                      One gentle reminder time, and a palette for the room. Both can change
                      later in Settings.
                    </p>

                    <div className="finish__field">
                      <label className="field__label" htmlFor="onboarding-digest">
                        Daily digest
                      </label>
                      <div className="finish__time">
                        <input
                          id="onboarding-digest"
                          type="time"
                          className="input input--time"
                          value={dailyDigestTime}
                          onChange={(event) => setDailyDigestTime(event.target.value)}
                        />
                        <span className="field__hint">
                          A single summary reminder, only if rituals are waiting.
                        </span>
                      </div>
                    </div>

                    <div className="finish__field">
                      <span className="field__label">Theme</span>
                      <Segmented
                        value={theme}
                        onChange={setTheme}
                        label="Theme"
                        full
                        options={[
                          { value: 'light', label: 'Light', icon: <Sun size={13} /> },
                          { value: 'dark', label: 'Dark', icon: <Moon size={13} /> },
                          { value: 'system', label: 'System', icon: <Monitor size={13} /> }
                        ]}
                      />
                    </div>

                    <div className="finish__field">
                      <span className="field__label">Accent</span>
                      <div className="accent-row" role="group" aria-label="Accent colour">
                        {ACCENTS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            className="accent-choice"
                            data-accent-choice={option.value}
                            aria-pressed={accent === option.value}
                            onClick={() => setAccent(option.value)}
                          >
                            <span className="accent-choice__dot" aria-hidden="true" />
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <aside className="finish__summary" aria-label="Your choices">
                    <span className="finish__summary-icon">
                      <Sparkles size={17} strokeWidth={1.7} />
                    </span>
                    <p className="eyebrow">Your beginning</p>
                    <p className="finish__summary-title">
                      {selectedRitualCount === 0
                        ? 'A blank page'
                        : `${selectedRitualCount} ${
                            selectedRitualCount === 1 ? 'ritual' : 'rituals'
                          }`}
                    </p>
                    <ul className="finish__summary-list">
                      <li>
                        <span>Reminder</span>
                        <strong>{dailyDigestTime}</strong>
                      </li>
                      <li>
                        <span>Theme</span>
                        <strong>{theme}</strong>
                      </li>
                      <li>
                        <span>Accent</span>
                        <strong>{accent}</strong>
                      </li>
                    </ul>
                    <p className="finish__summary-note">
                      Everything is stored locally and can be exported at any time.
                    </p>
                  </aside>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="onboarding__foot">
          <div className="onboarding__dots" role="group" aria-label="Onboarding progress">
            {[0, 1, 2].map((index) => (
              <button
                key={index}
                type="button"
                className="onboarding__dot"
                data-active={index === step ? 'true' : 'false'}
                aria-label={`Go to step ${index + 1}`}
                aria-current={index === step ? 'step' : undefined}
                disabled={index > step}
                onClick={() => setStep(index)}
              />
            ))}
          </div>

          <div className="onboarding__actions">
            {step > 0 && (
              <button type="button" className="btn btn--ghost" onClick={() => setStep(step - 1)}>
                <ArrowLeft size={14} strokeWidth={1.8} />
                Back
              </button>
            )}
            {step < 2 ? (
              <button type="button" className="btn btn--primary" onClick={() => setStep(step + 1)}>
                {step === 0 ? 'Begin' : 'Continue'}
                <ArrowRight size={14} strokeWidth={1.9} />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void finish()}
                disabled={busy}
              >
                Open today
                <ArrowRight size={14} strokeWidth={1.9} />
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}

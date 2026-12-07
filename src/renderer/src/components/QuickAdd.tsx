import { useEffect, useState } from 'react'
import { Coffee, Moon, Plus, Sparkles, Sun } from 'lucide-react'
import type { ColorTag, TimeOfDay } from '@shared/types'
import { ALL_DAYS, TIME_OF_DAY_LABELS } from '@shared/types'
import { useApp } from '../state/AppContext'
import { Modal } from '../components/Modal'
import { Segmented } from '../components/Controls'

const SECTION_META: Record<
  TimeOfDay,
  { icon: typeof Sun; iconName: string; color: ColorTag }
> = {
  morning: { icon: Coffee, iconName: 'sun', color: 'gold' },
  afternoon: { icon: Sun, iconName: 'target', color: 'forest' },
  evening: { icon: Moon, iconName: 'lamp', color: 'vermilion' },
  anytime: { icon: Sparkles, iconName: 'sparkles', color: 'muted' }
}

export function QuickAdd() {
  const { quickAdd, closeQuickAdd, createRitual, notify } = useApp()
  const [title, setTitle] = useState('')
  const [section, setSection] = useState<TimeOfDay>('morning')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!quickAdd.open) return
    setTitle('')
    setSection(quickAdd.section)
    setError(null)
    setBusy(false)
  }, [quickAdd.open, quickAdd.section])

  const submit = async (): Promise<void> => {
    const trimmed = title.trim()
    if (!trimmed) {
      setError('Give it a name first — even a small one.')
      return
    }
    const meta = SECTION_META[section]
    setBusy(true)
    try {
      await createRitual({
        title: trimmed,
        timeOfDay: section,
        icon: meta.iconName,
        colorTag: meta.color,
        repeatDays: [...ALL_DAYS]
      })
      closeQuickAdd()
      notify(`Added to ${TIME_OF_DAY_LABELS[section].toLowerCase()}.`, 'success')
    } catch {
      setBusy(false)
    }
  }

  return (
    <Modal open={quickAdd.open} onClose={closeQuickAdd} label="Add a ritual" className="quick-add">
      <form
        className="quick-add__form"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <header className="quick-add__head">
          <div>
            <p className="eyebrow">A small addition</p>
            <h2 className="quick-add__title">What would you like to keep?</h2>
          </div>
        </header>

        <input
          className="input input--title"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            setError(null)
          }}
          placeholder="Read ten pages, drink some water…"
          aria-label="Ritual name"
          maxLength={120}
          autoFocus
        />
        {error && <p className="field-error">{error}</p>}

        <div className="quick-add__section">
          <span className="field__label">Part of the day</span>
          <Segmented
            value={section}
            onChange={setSection}
            label="Part of the day"
            full
            options={[
              { value: 'morning', label: 'Morning', icon: <Coffee size={13} /> },
              { value: 'afternoon', label: 'Afternoon', icon: <Sun size={13} /> },
              { value: 'evening', label: 'Evening', icon: <Moon size={13} /> },
              { value: 'anytime', label: 'Anytime', icon: <Sparkles size={13} /> }
            ]}
          />
        </div>

        <footer className="quick-add__foot">
          <p className="quick-add__hint">
            Notes, reminders and repeat days can be added afterwards.
          </p>
          <div className="quick-add__actions">
            <button type="button" className="btn btn--ghost" onClick={closeQuickAdd}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              <Plus size={14} strokeWidth={2} />
              Add to {TIME_OF_DAY_LABELS[section].toLowerCase()}
            </button>
          </div>
        </footer>
      </form>
    </Modal>
  )
}

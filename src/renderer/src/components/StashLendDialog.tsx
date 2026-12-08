import { useEffect, useState, type FormEvent } from 'react'
import { Undo2, UserRound } from 'lucide-react'
import type { StashItem } from '@shared/types'
import { borrowedSinceLabel } from '@shared/stash'
import { useApp } from '../state/AppContext'
import { Modal } from './Modal'

interface StashLendDialogProps {
  item: StashItem | null
  onClose: () => void
}

export function StashLendDialog({ item, onClose }: StashLendDialogProps) {
  const { setStashBorrower, notify } = useApp()
  const [borrower, setBorrower] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!item) return
    setBorrower(item.borrowedBy ?? '')
    setError(null)
    setSaving(false)
  }, [item?.id])

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (!item || saving) return
    const name = borrower.trim()
    if (!name) {
      setError('Add a name, or use “Mark returned” if it is back.')
      return
    }
    setSaving(true)
    try {
      await setStashBorrower(item.id, name)
      notify(`Marked as lent to ${name}.`, 'success')
      onClose()
    } catch {
      // The context already surfaces the error.
    } finally {
      setSaving(false)
    }
  }

  const giveBack = async (): Promise<void> => {
    if (!item || saving) return
    setSaving(true)
    try {
      await setStashBorrower(item.id, null)
      notify(`${item.name} is back in the stash.`, 'success')
      onClose()
    } catch {
      // The context already surfaces the error.
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={Boolean(item)} onClose={onClose} label="Lend this item" className="lend-modal">
      {item && (
        <form onSubmit={(event) => void save(event)}>
          <header className="lend-modal__head">
            <span className="lend-modal__mark" aria-hidden="true">
              <UserRound size={17} strokeWidth={1.8} />
            </span>
            <div>
              <p className="eyebrow">{item.borrowedBy ? 'Out on loan' : 'Lend it out'}</p>
              <h2 className="lend-modal__title">{item.name}</h2>
            </div>
          </header>

          {item.borrowedBy && (
            <p className="lend-modal__current">
              With <strong>{item.borrowedBy}</strong> · {borrowedSinceLabel(item.borrowedAt).toLowerCase()}.
            </p>
          )}

          <div className="field">
            <label className="field__label" htmlFor="stash-borrower">
              Who has it?
            </label>
            <input
              id="stash-borrower"
              className="input"
              value={borrower}
              maxLength={120}
              onChange={(event) => setBorrower(event.target.value)}
              placeholder="A name you will recognise later"
              autoFocus
            />
            <span className="field__hint">
              The shelf will remember who has it and since when.
            </span>
          </div>

          {error && <p className="field-error field-error--block">{error}</p>}

          <div className="lend-modal__actions">
            {item.borrowedBy && (
              <button
                type="button"
                className="btn btn--ghost lend-modal__return"
                onClick={() => void giveBack()}
                disabled={saving}
              >
                <Undo2 size={14} strokeWidth={1.9} />
                Mark returned
              </button>
            )}
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : item.borrowedBy ? 'Update loan' : 'Mark as lent'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

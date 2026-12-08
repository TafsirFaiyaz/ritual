import { useEffect, useState, type FormEvent } from 'react'
import { ImagePlus, MapPin, Trash2, X } from 'lucide-react'
import type { StashItem } from '@shared/types'
import { useApp } from '../state/AppContext'
import { Drawer, CloseButton } from './Modal'

interface StashEditorProps {
  open: boolean
  item: StashItem | null
  onClose: () => void
}

export function StashEditor({ open, item, onClose }: StashEditorProps) {
  const {
    createStashItem,
    updateStashItem,
    deleteStashItem,
    pickImage,
    requestConfirm,
    notify
  } = useApp()
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [container, setContainer] = useState('')
  const [note, setNote] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [imageName, setImageName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(item?.name ?? '')
    setLocation(item?.location ?? '')
    setContainer(item?.container ?? '')
    setNote(item?.note ?? '')
    setImage(item?.image ?? null)
    setImageName('')
    setError(null)
    setSaving(false)
    setPicking(false)
  }, [open, item?.id])

  const pick = async (): Promise<void> => {
    setPicking(true)
    try {
      const result = await pickImage()
      if (!result.canceled && result.dataUrl) {
        setImage(result.dataUrl)
        setImageName(result.name ?? 'Selected picture')
      }
    } catch {
      // The context already surfaces the error.
    } finally {
      setPicking(false)
    }
  }

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (saving) return
    const cleanName = name.trim()
    const cleanLocation = location.trim()
    if (!cleanName) {
      setError('Give this item a name first.')
      return
    }
    if (!cleanLocation) {
      setError('Say where it lives — a room, cupboard or box.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      if (item) {
        await updateStashItem(item.id, {
          name: cleanName,
          location: cleanLocation,
          container,
          note,
          image
        })
        notify('Stash item updated.', 'success')
      } else {
        await createStashItem({
          name: cleanName,
          location: cleanLocation,
          container,
          note,
          image
        })
        notify('Added to your stash.', 'success')
      }
      onClose()
    } catch {
      // The context already surfaces the error.
    } finally {
      setSaving(false)
    }
  }

  const remove = async (): Promise<void> => {
    if (!item) return
    const confirmed = await requestConfirm({
      title: 'Remove this item?',
      body: `“${item.name}” will be removed from your stash. This cannot be undone.`,
      confirmLabel: 'Remove',
      tone: 'danger'
    })
    if (!confirmed) return
    await deleteStashItem(item.id)
    notify('Item removed from your stash.', 'success')
    onClose()
  }

  return (
    <Drawer open={open} onClose={onClose} label={item ? 'Edit stash item' : 'New stash item'}>
      <form className="editor stash-editor" onSubmit={(event) => void submit(event)}>
        <header className="editor__head">
          <div>
            <p className="eyebrow">{item ? 'Edit item' : 'Put it somewhere'}</p>
            <h2 className="editor__title">{item ? item.name : 'A new thing to remember'}</h2>
          </div>
          <CloseButton onClick={onClose} />
        </header>

        <div className="editor__scroll">
          <div className="field">
            <label className="field__label" htmlFor="stash-name">
              What is it?
            </label>
            <input
              id="stash-name"
              className="input input--title"
              value={name}
              maxLength={160}
              onChange={(event) => setName(event.target.value)}
              placeholder="Passport, spare keys, tent poles…"
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="stash-location">
              <MapPin size={12} strokeWidth={1.9} aria-hidden="true" /> Where does it live?
            </label>
            <input
              id="stash-location"
              className="input"
              value={location}
              maxLength={120}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Loft, hall cupboard, study…"
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="stash-container">
              Container <span className="field__optional">optional</span>
            </label>
            <input
              id="stash-container"
              className="input"
              value={container}
              maxLength={120}
              onChange={(event) => setContainer(event.target.value)}
              placeholder="Grey duffel, fireproof box, bottom drawer…"
            />
            <span className="field__hint">
              A container makes the place easier to picture. “Behind the water tank” works too.
            </span>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="stash-note">
              A note for future you <span className="field__optional">optional</span>
            </label>
            <textarea
              id="stash-note"
              className="input textarea stash-editor__note"
              value={note}
              maxLength={4000}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Which folder? Which key? Anything you will have forgotten by the time you need it."
            />
          </div>

          <div className="field field--ruled">
            <span className="field__label">
              Picture <span className="field__optional">optional</span>
            </span>
            {image ? (
              <div className="library-image-preview">
                <img src={image} alt="Selected item" />
                <div className="library-image-preview__bar">
                  <span>{imageName || 'Picture attached'}</span>
                  <button
                    type="button"
                    className="icon-btn icon-btn--sm"
                    onClick={() => {
                      setImage(null)
                      setImageName('')
                    }}
                    aria-label="Remove picture"
                    title="Remove picture"
                  >
                    <X size={14} strokeWidth={1.8} />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="library-image-add"
                onClick={() => void pick()}
                disabled={picking}
              >
                <span className="library-image-add__icon">
                  <ImagePlus size={16} strokeWidth={1.8} />
                </span>
                <span>
                  <strong>{picking ? 'Opening your pictures…' : 'Attach a picture'}</strong>
                  <small>Useful for a box, a shelf, or the thing itself.</small>
                </span>
              </button>
            )}
          </div>

          {item && (
            <p className="stash-editor__lent">
              {item.borrowedBy
                ? `Currently with ${item.borrowedBy}. Use the lend button on the shelf to change that.`
                : 'Use the lend button on the shelf when this goes out on loan.'}
            </p>
          )}

          {error && <p className="field-error field-error--block">{error}</p>}
        </div>

        <footer className="editor__foot">
          <div>
            {item && (
              <button type="button" className="editor__delete" onClick={() => void remove()}>
                <Trash2 size={13} strokeWidth={1.8} />
                Remove from stash
              </button>
            )}
          </div>
          <div className="editor__foot-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : item ? 'Save changes' : 'Add to stash'}
            </button>
          </div>
        </footer>
      </form>
    </Drawer>
  )
}

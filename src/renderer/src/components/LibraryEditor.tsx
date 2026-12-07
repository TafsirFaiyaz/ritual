import { useEffect, useState, type FormEvent } from 'react'
import { ImagePlus, Link2, StickyNote, Trash2, X } from 'lucide-react'
import type { LibraryItem, LibraryKind } from '@shared/types'
import { normalizeHttpUrl } from '@shared/library'
import { useApp } from '../state/AppContext'
import { Drawer, CloseButton } from './Modal'
import { Segmented, Toggle } from './Controls'

interface LibraryEditorProps {
  open: boolean
  item: LibraryItem | null
  onClose: () => void
}

export function LibraryEditor({ open, item, onClose }: LibraryEditorProps) {
  const {
    createLibraryItem,
    updateLibraryItem,
    deleteLibraryItem,
    pickLibraryImage,
    requestConfirm,
    notify
  } = useApp()
  const [kind, setKind] = useState<LibraryKind>('link')
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [imageName, setImageName] = useState('')
  const [pinned, setPinned] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    if (!open) return
    setKind(item?.kind ?? 'link')
    setTitle(item?.title ?? '')
    setUrl(item?.url ?? '')
    setNote(item?.note ?? '')
    setImage(item?.image ?? null)
    setImageName('')
    setPinned(item?.pinned ?? false)
    setError(null)
    setSaving(false)
    setPicking(false)
  }, [open, item?.id])

  const pickImage = async (): Promise<void> => {
    setPicking(true)
    try {
      const result = await pickLibraryImage()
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
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setError('Give this keepsake a title first.')
      return
    }
    let cleanUrl: string | null = null
    if (kind === 'link') {
      cleanUrl = normalizeHttpUrl(url)
      if (!cleanUrl) {
        setError('Add a valid http or https link, such as example.com.')
        return
      }
    }
    setError(null)
    setSaving(true)
    try {
      if (item) {
        await updateLibraryItem(item.id, {
          kind,
          title: cleanTitle,
          url: kind === 'link' ? cleanUrl : null,
          note,
          image,
          pinned
        })
        notify('Keepsake updated.', 'success')
      } else {
        await createLibraryItem({
          kind,
          title: cleanTitle,
          url: kind === 'link' ? cleanUrl : null,
          note,
          image,
          pinned
        })
        notify(kind === 'link' ? 'Link added to your library.' : 'Note added to your library.', 'success')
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
      title: 'Remove this keepsake?',
      body: `“${item.title}” will be removed from your library. This cannot be undone.`,
      confirmLabel: 'Remove',
      tone: 'danger'
    })
    if (!confirmed) return
    await deleteLibraryItem(item.id)
    notify('Keepsake removed.', 'success')
    onClose()
  }

  return (
    <Drawer open={open} onClose={onClose} label={item ? 'Edit keepsake' : 'New keepsake'}>
      <form className="editor library-editor" onSubmit={(event) => void submit(event)}>
        <header className="editor__head">
          <div>
            <p className="eyebrow">{item ? 'Edit keepsake' : 'Keep something'}</p>
            <h2 className="editor__title">{kind === 'link' ? 'A link worth keeping' : 'A note for later'}</h2>
          </div>
          <CloseButton onClick={onClose} />
        </header>

        <div className="editor__scroll">
          <div className="field">
            <span className="field__label">Kind</span>
            <Segmented
              value={kind}
              onChange={setKind}
              label="Keepsake kind"
              full
              options={[
                { value: 'link', label: 'Link', icon: <Link2 size={13} strokeWidth={1.8} /> },
                { value: 'note', label: 'Note', icon: <StickyNote size={13} strokeWidth={1.8} /> }
              ]}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="library-title">
              Title
            </label>
            <input
              id="library-title"
              className="input input--title"
              value={title}
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={kind === 'link' ? 'A name for this link' : 'A name for this note'}
              autoFocus
            />
          </div>

          {kind === 'link' && (
            <div className="field">
              <label className="field__label" htmlFor="library-url">
                Link
              </label>
              <input
                id="library-url"
                className="input"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com"
                spellCheck={false}
                autoComplete="off"
              />
              <span className="field__hint">Bare domains are fine — Ritual adds https:// for you.</span>
            </div>
          )}

          <div className="field">
            <label className="field__label" htmlFor="library-note">
              {kind === 'link' ? 'Why it matters' : 'The note'} <span className="field__optional">optional</span>
            </label>
            <textarea
              id="library-note"
              className="input textarea library-editor__note"
              value={note}
              maxLength={8000}
              onChange={(event) => setNote(event.target.value)}
              placeholder={
                kind === 'link'
                  ? 'A line about why you want to come back to this.'
                  : 'Write the thing you want to keep. A quote, a recipe, an idea…'
              }
            />
          </div>

          <div className="field field--ruled">
            <span className="field__label">
              Picture <span className="field__optional">optional</span>
            </span>
            {image ? (
              <div className="library-image-preview">
                <img src={image} alt="Selected keepsake" />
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
                onClick={() => void pickImage()}
                disabled={picking}
              >
                <span className="library-image-add__icon">
                  <ImagePlus size={16} strokeWidth={1.8} />
                </span>
                <span>
                  <strong>{picking ? 'Opening your pictures…' : 'Attach a picture'}</strong>
                  <small>PNG, JPEG, WebP or GIF. Stored inside your local data file.</small>
                </span>
              </button>
            )}
          </div>

          <div className="setting-row library-pin-row">
            <div className="setting-row__copy">
              <span className="setting-row__title">Pin to the top</span>
              <p className="setting-row__hint">Keep this within reach in the library.</p>
            </div>
            <Toggle checked={pinned} onChange={setPinned} label="Pin to the top" />
          </div>

          {error && <p className="field-error field-error--block">{error}</p>}
        </div>

        <footer className="editor__foot">
          <div>
            {item && (
              <button type="button" className="editor__delete" onClick={() => void remove()}>
                <Trash2 size={13} strokeWidth={1.8} />
                Remove from library
              </button>
            )}
          </div>
          <div className="editor__foot-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Saving…' : item ? 'Save changes' : 'Add to library'}
            </button>
          </div>
        </footer>
      </form>
    </Drawer>
  )
}

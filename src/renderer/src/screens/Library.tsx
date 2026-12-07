import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import {
  BookMarked,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote
} from 'lucide-react'
import type { LibraryItem } from '@shared/types'
import { domainFromUrl } from '@shared/library'
import { useApp } from '../state/AppContext'
import { LibraryEditor } from '../components/LibraryEditor'

type LibraryFilter = 'all' | 'link' | 'note'

function LibraryCard({
  item,
  onEdit,
  onOpen,
  onPin
}: {
  item: LibraryItem
  onEdit: () => void
  onOpen: () => void
  onPin: () => void
}) {
  const KindIcon = item.kind === 'link' ? Link2 : StickyNote
  const domain = domainFromUrl(item.url)

  return (
    <article className="library-card" data-kind={item.kind}>
      {item.image ? (
        <button type="button" className="library-card__image" onClick={onEdit} aria-label={`Edit ${item.title}`}>
          <img src={item.image} alt="" loading="lazy" />
        </button>
      ) : (
        <div className="library-card__blank" aria-hidden="true">
          <KindIcon size={22} strokeWidth={1.4} />
        </div>
      )}

      <div className="library-card__body">
        <div className="library-card__kicker">
          <span className="library-kind">
            <KindIcon size={11} strokeWidth={2} />
            {item.kind === 'link' ? 'Link' : 'Note'}
          </span>
          <button
            type="button"
            className="library-pin"
            aria-pressed={item.pinned}
            onClick={onPin}
            aria-label={item.pinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
            title={item.pinned ? 'Unpin' : 'Pin to top'}
          >
            {item.pinned ? <Pin size={12} strokeWidth={2} /> : <PinOff size={12} strokeWidth={1.8} />}
          </button>
        </div>

        <button type="button" className="library-card__title" onClick={onEdit}>
          {item.title}
        </button>

        {item.note ? (
          <p className="library-card__note">{item.note}</p>
        ) : (
          <p className="library-card__note library-card__note--quiet">
            {item.kind === 'link' ? 'No note added yet.' : 'A quietly kept note.'}
          </p>
        )}

        <div className="library-card__foot">
          <span className="library-card__meta">
            {item.kind === 'link' && domain ? domain : format(new Date(item.updatedAt), 'd MMM yyyy')}
          </span>
          <div className="library-card__actions">
            {item.kind === 'link' && item.url && (
              <button
                type="button"
                className="icon-btn icon-btn--sm"
                onClick={onOpen}
                aria-label={`Open ${item.title}`}
                title="Open link"
              >
                <ExternalLink size={13} strokeWidth={1.8} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn icon-btn--sm"
              onClick={onEdit}
              aria-label={`Edit ${item.title}`}
              title="Edit"
            >
              <Pencil size={13} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

export function Library() {
  const { snapshot, openExternal, toggleLibraryPin } = useApp()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<LibraryFilter>('all')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const items = snapshot?.library ?? []
  const editing = editingId ? items.find((item) => item.id === editingId) ?? null : null

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items
      .filter((item) => {
        if (filter !== 'all' && item.kind !== filter) return false
        if (!needle) return true
        return (
          item.title.toLowerCase().includes(needle) ||
          item.note.toLowerCase().includes(needle) ||
          (item.url ?? '').toLowerCase().includes(needle)
        )
      })
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)
      )
  }, [filter, items, query])

  const pinned = filtered.filter((item) => item.pinned)
  const rest = filtered.filter((item) => !item.pinned)
  const imageCount = items.filter((item) => item.image).length

  const openNew = (): void => {
    setEditingId(null)
    setEditorOpen(true)
  }

  const openEdit = (id: string): void => {
    setEditingId(id)
    setEditorOpen(true)
  }

  const closeEditor = (): void => {
    setEditorOpen(false)
    setEditingId(null)
  }

  const openLink = (item: LibraryItem): void => {
    if (!item.url) return
    void openExternal(item.url).catch(() => undefined)
  }

  const pin = (item: LibraryItem): void => {
    void toggleLibraryPin(item.id).catch(() => undefined)
  }

  const renderGrid = (list: LibraryItem[]) => (
    <div className="library-grid">
      {list.map((item) => (
        <LibraryCard
          key={item.id}
          item={item}
          onEdit={() => openEdit(item.id)}
          onOpen={() => openLink(item)}
          onPin={() => pin(item)}
        />
      ))}
    </div>
  )

  return (
    <div className="library-screen">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">Things worth keeping</p>
          <h1 className="display screen-title">Library</h1>
          <p className="screen-sub">
            Links, passages and pictures that deserve a second look. Kept in the same warm paper as
            everything else.
          </p>
        </div>
        <button type="button" className="btn btn--primary screen-action" onClick={openNew}>
          <Plus size={15} strokeWidth={2} />
          New keepsake
        </button>
      </header>

      <div className="library-toolbar">
        <label className="library-search">
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, notes and links"
            aria-label="Search library"
          />
        </label>
        <div className="segmented segmented--sm" role="group" aria-label="Library filter">
          {(
            [
              ['all', 'Everything'],
              ['link', 'Links'],
              ['note', 'Notes']
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="segmented__item"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="library-toolbar__meta">
          {items.length} {items.length === 1 ? 'keepsake' : 'keepsakes'}
          {imageCount > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              {imageCount} {imageCount === 1 ? 'picture' : 'pictures'}
            </>
          )}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="empty-card">
          <span className="empty-card__mark">
            <BookMarked size={21} strokeWidth={1.7} />
          </span>
          <h2 className="empty-card__title">A shelf for the good stuff.</h2>
          <p className="empty-card__text">
            Save a website you keep meaning to return to, a passage you want to remember, or a
            picture that belongs with the thought.
          </p>
          <div className="empty-card__actions">
            <button type="button" className="btn btn--primary" onClick={openNew}>
              <Plus size={15} strokeWidth={2} />
              Add the first keepsake
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-card">
          <span className="empty-card__mark">
            <Search size={20} strokeWidth={1.7} />
          </span>
          <h2 className="empty-card__title">Nothing on this shelf.</h2>
          <p className="empty-card__text">
            No keepsakes match that search or filter. Try a wider word, or add something new.
          </p>
        </div>
      ) : (
        <div className="library-groups">
          {pinned.length > 0 && (
            <section className="library-group" aria-label="Pinned keepsakes">
              <header className="library-group__head">
                <h2>
                  <Pin size={11} strokeWidth={2} /> Pinned
                </h2>
                <span>{pinned.length}</span>
              </header>
              {renderGrid(pinned)}
            </section>
          )}

          <section className="library-group" aria-label="All keepsakes">
            <header className="library-group__head">
              <h2>
                {pinned.length > 0 ? 'Everything else' : 'All keepsakes'}
              </h2>
              <span>{rest.length}</span>
            </header>
            {rest.length > 0 ? (
              renderGrid(rest)
            ) : (
              <p className="library-group__empty">
                <ImageIcon size={13} strokeWidth={1.8} /> Everything here is pinned above.
              </p>
            )}
          </section>
        </div>
      )}

      <LibraryEditor open={editorOpen} item={editing} onClose={closeEditor} />
    </div>
  )
}

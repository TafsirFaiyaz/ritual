import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Archive,
  Boxes,
  Check,
  MapPin,
  Pencil,
  Plus,
  Search,
  UserRound
} from 'lucide-react'
import type { StashItem } from '@shared/types'
import {
  borrowedSinceLabel,
  filterStash,
  groupStashByLocation,
  lastSeenLabel,
  type StashFilter
} from '@shared/stash'
import { useApp } from '../state/AppContext'
import { StashEditor } from '../components/StashEditor'
import { StashLendDialog } from '../components/StashLendDialog'

function StashRow({
  item,
  now,
  onEdit,
  onLend,
  onFound
}: {
  item: StashItem
  now: Date
  onEdit: () => void
  onLend: () => void
  onFound: () => void
}) {
  const lent = Boolean(item.borrowedBy)
  return (
    <article className="stash-row" data-lent={lent ? 'true' : 'false'}>
      <div className="stash-row__thumb" aria-hidden="true">
        {item.image ? <img src={item.image} alt="" loading="lazy" /> : <Boxes size={20} strokeWidth={1.5} />}
      </div>

      <div className="stash-row__main">
        <div className="stash-row__head">
          <h3 className="stash-row__name">{item.name}</h3>
          {lent && (
            <span className="stash-lent">
              <UserRound size={10} strokeWidth={2} />
              With {item.borrowedBy}
            </span>
          )}
        </div>

        <p className="stash-row__place">
          {item.container ? (
            <>
              <Archive size={11} strokeWidth={1.9} aria-hidden="true" />
              <span className="stash-row__container">{item.container}</span>
            </>
          ) : (
            <span className="stash-row__container stash-row__container--quiet">No container noted</span>
          )}
          <span className="stash-row__dot" aria-hidden="true">·</span>
          <span>{lent ? borrowedSinceLabel(item.borrowedAt, now).toLowerCase() : lastSeenLabel(item.lastSeenAt, now).toLowerCase()}</span>
        </p>

        {item.note && <p className="stash-row__note">{item.note}</p>}
      </div>

      <div className="stash-row__actions">
        <button
          type="button"
          className="stash-found"
          onClick={onFound}
          title="I saw it here just now"
        >
          <Check size={13} strokeWidth={2} />
          Found
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--sm stash-row__icon"
          onClick={onLend}
          aria-label={lent ? `Change who has ${item.name}` : `Lend ${item.name}`}
          title={lent ? 'Change loan or mark returned' : 'Lend to someone'}
        >
          <UserRound size={14} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="icon-btn icon-btn--sm stash-row__icon"
          onClick={onEdit}
          aria-label={`Edit ${item.name}`}
          title="Edit"
        >
          <Pencil size={14} strokeWidth={1.8} />
        </button>
      </div>
    </article>
  )
}

export function Stash() {
  const { snapshot, now, markStashSeen, notify } = useApp()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StashFilter>('all')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [lendingId, setLendingId] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const items = snapshot?.stash ?? []
  const editing = editingId ? items.find((item) => item.id === editingId) ?? null : null
  const lending = lendingId ? items.find((item) => item.id === lendingId) ?? null : null

  const filtered = useMemo(() => filterStash(items, query, filter), [filter, items, query])
  const groups = useMemo(() => groupStashByLocation(filtered), [filtered])
  const lentCount = items.filter((item) => item.borrowedBy).length

  useEffect(() => {
    const handle = (event: KeyboardEvent): void => {
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])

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

  const openLend = (id: string): void => {
    setLendingId(id)
  }

  const found = (item: StashItem): void => {
    void markStashSeen(item.id)
      .then(() => notify(`${item.name} marked as seen today.`, 'success'))
      .catch(() => undefined)
  }

  return (
    <div className="stash-screen">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">A place for everything</p>
          <h1 className="display screen-title">Stash</h1>
          <p className="screen-sub">
            For the passport, the spare keys, the tent poles — the things you need twice a year and
            can never find when you do. Write down where they live once.
          </p>
        </div>
        <button type="button" className="btn btn--primary screen-action" onClick={openNew}>
          <Plus size={15} strokeWidth={2} />
          New item
        </button>
      </header>

      <div className="list-toolbar stash-toolbar">
        <label className="search-field">
          <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && query) {
                event.preventDefault()
                setQuery('')
              }
            }}
            placeholder="Where is…? Try “passport”, “loft” or “Sam”"
            aria-label="Search your stash"
          />
          <kbd className="search-field__hint">⌘F</kbd>
        </label>
        <div className="segmented segmented--sm" role="group" aria-label="Stash filter">
          {(
            [
              ['all', 'Everything'],
              ['here', 'Here'],
              ['lent', 'Lent out']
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
        <span className="list-toolbar__meta">
          {items.length} {items.length === 1 ? 'thing' : 'things'}
          {lentCount > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              {lentCount} lent out
            </>
          )}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="empty-card">
          <span className="empty-card__mark">
            <Boxes size={21} strokeWidth={1.7} />
          </span>
          <h2 className="empty-card__title">Nothing lost yet.</h2>
          <p className="empty-card__text">
            Add the things you only need occasionally: documents, tools, seasonal gear, the one
            cable that makes the projector work. Future you will be grateful.
          </p>
          <div className="empty-card__actions">
            <button type="button" className="btn btn--primary" onClick={openNew}>
              <Plus size={15} strokeWidth={2} />
              Add the first thing
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-card">
          <span className="empty-card__mark">
            <Search size={20} strokeWidth={1.7} />
          </span>
          <h2 className="empty-card__title">Not on this shelf.</h2>
          <p className="empty-card__text">
            Nothing matches “{query.trim() || (filter === 'lent' ? 'lent out' : 'here')}”. Try a
            different word, or widen the filter.
          </p>
        </div>
      ) : (
        <div className="stash-groups">
          {groups.map((group) => (
            <section className="stash-group" key={group.location} aria-label={`${group.location} items`}>
              <header className="stash-group__head">
                <h2>
                  <MapPin size={12} strokeWidth={2} />
                  {group.location}
                </h2>
                <span>{group.items.length}</span>
              </header>
              <div className="stash-list">
                {group.items.map((item) => (
                  <StashRow
                    key={item.id}
                    item={item}
                    now={now}
                    onEdit={() => openEdit(item.id)}
                    onLend={() => openLend(item.id)}
                    onFound={() => found(item)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <StashEditor open={editorOpen} item={editing} onClose={closeEditor} />
      <StashLendDialog item={lending} onClose={() => setLendingId(null)} />
    </div>
  )
}

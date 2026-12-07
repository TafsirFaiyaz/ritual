import { useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Archive, Coffee, Moon, Plus, Sparkles, Sun } from 'lucide-react'
import { computeRitualStreak } from '@shared/streaks'
import type { Ritual, TimeOfDay } from '@shared/types'
import { TIME_OF_DAY_LABELS, TIME_OF_DAY_ORDER } from '@shared/types'
import { useApp } from '../state/AppContext'
import { ManageRow } from '../components/ManageRow'
import { Segmented } from '../components/Controls'
import { applyGroupOrder, moveId } from '../lib/drag'

const SECTION_ICONS: Record<TimeOfDay, typeof Sun> = {
  morning: Coffee,
  afternoon: Sun,
  evening: Moon,
  anytime: Sparkles
}

type Tab = 'active' | 'archived'

export function Rituals() {
  const { snapshot, now, openEditor, openQuickAdd, reorderRituals } = useApp()
  const [tab, setTab] = useState<Tab>('active')
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)

  if (!snapshot) return null

  const active = snapshot.rituals
    .filter((ritual) => !ritual.deletedAt && !ritual.archivedAt)
    .sort((a, b) => a.order - b.order)
  const archived = snapshot.rituals
    .filter((ritual) => !ritual.deletedAt && ritual.archivedAt)
    .sort((a, b) => (b.archivedAt ?? '').localeCompare(a.archivedAt ?? ''))

  const commitOrder = (group: Ritual[], draggedId: string, targetId: string): void => {
    const groupIds = group.map((ritual) => ritual.id)
    const newGroupIds = moveId(groupIds, draggedId, targetId)
    if (newGroupIds === groupIds) return
    const allIds = snapshot.rituals
      .filter((ritual) => !ritual.deletedAt)
      .sort((a, b) => a.order - b.order)
      .map((ritual) => ritual.id)
    void reorderRituals(applyGroupOrder(allIds, groupIds, newGroupIds))
  }

  const moveByKeyboard = (group: Ritual[], id: string, direction: 'up' | 'down'): void => {
    const index = group.findIndex((ritual) => ritual.id === id)
    const target = group[index + (direction === 'up' ? -1 : 1)]
    if (!target) return
    commitOrder(group, id, target.id)
  }

  return (
    <div className="rituals-screen">
      <header className="screen-head">
        <div className="screen-head__copy">
          <p className="eyebrow">The full shape</p>
          <h1 className="display screen-title">Rituals</h1>
          <p className="screen-sub">
            {active.length === 0
              ? 'Nothing here yet. Add the smallest thing that would help.'
              : `${active.length} ${active.length === 1 ? 'ritual' : 'rituals'} across your days.`}
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => openEditor(null)}>
          <Plus size={15} strokeWidth={1.9} />
          New ritual
        </button>
      </header>

      <div className="toolbar">
        <Segmented
          value={tab}
          onChange={setTab}
          label="Ritual list"
          size="sm"
          options={[
            { value: 'active', label: `Active · ${active.length}` },
            { value: 'archived', label: `Archived · ${archived.length}` }
          ]}
        />
        <span className="toolbar__hint">
          {tab === 'active' ? 'Drag to rearrange within a part of the day.' : 'Restoring keeps the history.'}
        </span>
      </div>

      {tab === 'active' ? (
        active.length === 0 ? (
          <div className="empty-card">
            <span className="empty-card__mark" aria-hidden="true">
              <Sparkles size={20} strokeWidth={1.6} />
            </span>
            <h2 className="empty-card__title">A blank page, for now.</h2>
            <p className="empty-card__text">
              Start with one ritual. A glass of water, a short walk, a line in a notebook —
              anything you would like to keep.
            </p>
            <div className="empty-card__actions">
              <button type="button" className="btn btn--primary" onClick={() => openEditor(null)}>
                <Plus size={15} strokeWidth={1.9} />
                Create a ritual
              </button>
            </div>
          </div>
        ) : (
          <div className="rituals-groups">
            {TIME_OF_DAY_ORDER.map((key) => {
              const group = active.filter((ritual) => ritual.timeOfDay === key)
              if (group.length === 0) return null
              const Icon = SECTION_ICONS[key]
              return (
                <section className="ritual-section" key={key} aria-label={TIME_OF_DAY_LABELS[key]}>
                  <header className="section-head">
                    <div className="section-head__label">
                      <span className="section-head__icon" aria-hidden="true">
                        <Icon size={14} strokeWidth={1.7} />
                      </span>
                      <h2>{TIME_OF_DAY_LABELS[key]}</h2>
                      <span className="section-head__count tabular">{group.length}</span>
                    </div>
                    <button
                      type="button"
                      className="section-add"
                      onClick={() => openQuickAdd(key)}
                      aria-label={`Add a ${TIME_OF_DAY_LABELS[key].toLowerCase()} ritual`}
                    >
                      <Plus size={13} strokeWidth={1.9} />
                      Add
                    </button>
                  </header>
                  <ul className="manage-list">
                    <AnimatePresence initial={false}>
                      {group.map((ritual) => (
                        <ManageRow
                          key={ritual.id}
                          ritual={ritual}
                          streak={computeRitualStreak(ritual, snapshot.completions, now)}
                          canDrag
                          dragging={dragId === ritual.id}
                          dragOver={overId === ritual.id && dragId !== ritual.id}
                          onDragStart={() => setDragId(ritual.id)}
                          onDragOver={() => setOverId(ritual.id)}
                          onDragEnd={() => {
                            setDragId(null)
                            setOverId(null)
                          }}
                          onDrop={() => {
                            if (dragId) commitOrder(group, dragId, ritual.id)
                            setDragId(null)
                            setOverId(null)
                          }}
                          onMove={(direction) => moveByKeyboard(group, ritual.id, direction)}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                </section>
              )
            })}
          </div>
        )
      ) : archived.length === 0 ? (
        <div className="empty-card">
          <span className="empty-card__mark" aria-hidden="true">
            <Archive size={19} strokeWidth={1.6} />
          </span>
          <h2 className="empty-card__title">Nothing archived.</h2>
          <p className="empty-card__text">
            When a ritual is no longer part of your days, archive it instead of deleting.
            Its history stays warm and its check-ins stay counted.
          </p>
        </div>
      ) : (
        <ul className="manage-list manage-list--archived">
          {archived.map((ritual) => (
            <ManageRow key={ritual.id} ritual={ritual} streak={0} />
          ))}
        </ul>
      )}
    </div>
  )
}

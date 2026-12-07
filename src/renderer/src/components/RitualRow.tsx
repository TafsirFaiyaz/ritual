import { useState } from 'react'
import { motion } from 'motion/react'
import { Clock3, GripVertical, MoreHorizontal } from 'lucide-react'
import type { RitualView } from '@shared/types'
import { formatTime12 } from '@shared/date'
import { useApp } from '../state/AppContext'
import { colorTagVar } from '../lib/format'
import { playCheckSound } from '../lib/sound'
import { RitualCheckbox } from './RitualCheckbox'
import { RowMenu } from './RowMenu'

interface RitualRowProps {
  view: RitualView
  dateKey: string
  highlighted?: boolean
  dragging?: boolean
  dragOver?: boolean
  canDrag?: boolean
  onDragStart?: (event: React.DragEvent) => void
  onDragEnd?: () => void
  onDragOver?: (event: React.DragEvent) => void
  onDrop?: (event: React.DragEvent) => void
  onMove?: (direction: 'up' | 'down') => void
}

export function RitualRow({
  view,
  dateKey,
  highlighted = false,
  dragging = false,
  dragOver = false,
  canDrag = false,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onMove
}: RitualRowProps) {
  const { toggleCompletion, snapshot, openEditor, highlightId } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const sound = snapshot?.settings.sound ?? true
  const isHighlighted = highlighted || highlightId === view.id
  const settled = view.completed || view.skipped

  const handleToggle = (completed: boolean): void => {
    if (completed) playCheckSound(sound)
    void toggleCompletion(view.id, dateKey, completed)
  }

  const className = [
    'ritual-row',
    view.completed ? 'ritual-row--done' : '',
    view.skipped ? 'ritual-row--skipped' : '',
    isHighlighted ? 'ritual-row--highlight' : '',
    dragging ? 'ritual-row--dragging' : '',
    dragOver ? 'ritual-row--dragover' : ''
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <motion.li
      id={`ritual-${view.id}`}
      layout={!settled ? 'position' : false}
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="ritual-row__inner">
        {canDrag && (
          <button
            type="button"
            className="row-grip"
            draggable
            aria-label={`Reorder ${view.title}. Press Alt with arrow keys to move.`}
            title="Drag to reorder"
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onKeyDown={(event) => {
              if (!event.altKey) return
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                onMove?.('up')
              } else if (event.key === 'ArrowDown') {
                event.preventDefault()
                onMove?.('down')
              }
            }}
          >
            <GripVertical size={14} strokeWidth={1.6} />
          </button>
        )}

        <RitualCheckbox
          checked={view.completed}
          skipped={view.skipped}
          onChange={handleToggle}
          label={`${view.completed ? 'Uncheck' : 'Mark'} ${view.title} ${
            view.completed ? 'incomplete' : 'complete'
          }`}
        />

        <div className="ritual-row__body">
          <div className="ritual-row__titleline">
            <span className="ritual-row__title">{view.title}</span>
            {view.skipped && <span className="row-badge">Skipped</span>}
          </div>
          {view.note && <p className="ritual-row__note">{view.note}</p>}
        </div>

        <div className="ritual-row__meta">
          {view.reminderTime && (
            <span className="time-pill tabular" title={`Reminder at ${formatTime12(view.reminderTime)}`}>
              <Clock3 size={11} strokeWidth={1.7} />
              {formatTime12(view.reminderTime)}
            </span>
          )}
          <span
            className="tag-dot"
            style={{ background: colorTagVar(view.colorTag) }}
            title={view.colorTag}
            aria-hidden="true"
          />
        </div>

        <button
          type="button"
          className="row-kebab"
          aria-label={`More actions for ${view.title}`}
          aria-expanded={menuOpen}
          onClick={(event) => {
            event.stopPropagation()
            setMenuOpen((value) => !value)
          }}
        >
          <MoreHorizontal size={17} strokeWidth={1.7} />
        </button>
      </div>

      {menuOpen && (
        <RowMenu
          ritual={view}
          dateKey={dateKey}
          mode="today"
          onEdit={() => openEditor(view.id)}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </motion.li>
  )
}

import { useState } from 'react'
import { Flame, GripVertical, MoreHorizontal } from 'lucide-react'
import { format } from 'date-fns'
import type { Ritual } from '@shared/types'
import { formatMinutes, formatTime12 } from '@shared/date'
import { repeatDaysLabel } from '@shared/recurrence'
import { useApp } from '../state/AppContext'
import { colorTagVar } from '../lib/format'
import { ritualIcon } from '../lib/icons'
import { RowMenu } from './RowMenu'

interface ManageRowProps {
  ritual: Ritual
  streak: number
  canDrag?: boolean
  dragging?: boolean
  dragOver?: boolean
  onDragStart?: () => void
  onDragOver?: () => void
  onDragEnd?: () => void
  onDrop?: () => void
  onMove?: (direction: 'up' | 'down') => void
}

export function ManageRow({
  ritual,
  streak,
  canDrag = false,
  dragging = false,
  dragOver = false,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
  onMove
}: ManageRowProps) {
  const { openEditor, today } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const Icon = ritualIcon(ritual.icon)
  const archived = Boolean(ritual.archivedAt)
  const meta = [repeatDaysLabel(ritual.repeatDays)]
  if (ritual.reminderTime) meta.push(formatTime12(ritual.reminderTime))
  if (ritual.estimatedMinutes) meta.push(formatMinutes(ritual.estimatedMinutes))
  if (archived) meta.push(`Archived ${format(new Date(ritual.archivedAt ?? ritual.createdAt), 'd MMM yyyy')}`)

  return (
    <li
      className={[
        'manage-row',
        archived ? 'manage-row--archived' : '',
        dragging ? 'manage-row--dragging' : '',
        dragOver ? 'manage-row--dragover' : ''
      ]
        .filter(Boolean)
        .join(' ')}
      draggable={canDrag}
      onDragStart={(event) => {
        if (!canDrag) return
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', ritual.id)
        onDragStart?.()
      }}
      onDragOver={(event) => {
        if (!canDrag) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        onDragOver?.()
      }}
      onDragEnd={onDragEnd}
      onDrop={(event) => {
        if (!canDrag) return
        event.preventDefault()
        onDrop?.()
      }}
    >
      {canDrag && (
        <button
          type="button"
          className="row-grip"
          aria-label={`Reorder ${ritual.title}. Press Alt with arrow keys to move.`}
          title="Drag to reorder"
          tabIndex={0}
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

      <span
        className="manage-row__icon"
        style={{ color: colorTagVar(ritual.colorTag) }}
        aria-hidden="true"
      >
        <Icon size={17} strokeWidth={1.7} />
      </span>

      <div className="manage-row__body">
        <div className="manage-row__titleline">
          <span className="manage-row__title">{ritual.title}</span>
          {archived && <span className="row-badge row-badge--archived">Archived</span>}
        </div>
        <span className="manage-row__meta">{meta.join(' · ')}</span>
      </div>

      {streak > 1 && (
        <span className="manage-row__streak" title={`${streak} day streak`}>
          <Flame size={12} strokeWidth={1.8} />
          {streak}
        </span>
      )}

      <button
        type="button"
        className="row-kebab"
        aria-label={`More actions for ${ritual.title}`}
        aria-expanded={menuOpen}
        onClick={(event) => {
          event.stopPropagation()
          setMenuOpen((value) => !value)
        }}
      >
        <MoreHorizontal size={17} strokeWidth={1.7} />
      </button>

      {menuOpen && (
        <RowMenu
          ritual={ritual}
          dateKey={today}
          mode="manage"
          onEdit={() => openEditor(ritual.id)}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </li>
  )
}

import { useEffect, useRef } from 'react'
import {
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Clock3,
  Copy,
  Pencil,
  Trash2,
  Undo2
} from 'lucide-react'
import type { Ritual } from '@shared/types'
import { useApp } from '../state/AppContext'

interface RowMenuProps {
  ritual: Ritual
  dateKey: string
  mode: 'today' | 'manage'
  onEdit: () => void
  onClose: () => void
}

export function RowMenu({ ritual, dateKey, mode, onEdit, onClose }: RowMenuProps) {
  const {
    duplicateRitual,
    archiveRitual,
    deleteRitual,
    skipRitual,
    snoozeRitual,
    notify,
    requestConfirm,
    snapshot
  } = useApp()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointer = (event: PointerEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const todayRecord =
    snapshot?.completions.find(
      (record) => record.dateKey === dateKey && record.ritualId === ritual.id
    ) ?? null
  const skipped = Boolean(todayRecord?.skipped) && !todayRecord?.completedAt

  const duplicate = async (): Promise<void> => {
    onClose()
    await duplicateRitual(ritual.id)
    notify('A copy has been added beside it.', 'success')
  }

  const toggleArchive = async (): Promise<void> => {
    onClose()
    await archiveRitual(ritual.id, !ritual.archivedAt)
    notify(ritual.archivedAt ? 'Ritual restored.' : 'Ritual archived. History is kept.', 'success')
  }

  const remove = async (): Promise<void> => {
    onClose()
    const ok = await requestConfirm({
      title: 'Delete this ritual?',
      body: 'Its past check-ins stay in your history, but the ritual will disappear from your lists. Archiving is the gentler choice.',
      confirmLabel: 'Delete ritual',
      tone: 'danger'
    })
    if (!ok) return
    await deleteRitual(ritual.id)
    notify('Ritual deleted. Its history remains.', 'success')
  }

  const snooze = async (option: '10m' | '1h' | 'tomorrow'): Promise<void> => {
    onClose()
    await snoozeRitual(ritual.id, dateKey, option)
    notify(
      option === '10m'
        ? 'Snoozed for 10 minutes.'
        : option === '1h'
          ? 'Snoozed for an hour.'
          : 'Snoozed until tomorrow.',
      'success'
    )
  }

  const toggleSkip = async (): Promise<void> => {
    onClose()
    await skipRitual(ritual.id, dateKey, !skipped)
    notify(skipped ? 'Back in today’s list.' : 'Skipped for today. No guilt.', 'success')
  }

  return (
    <div className="row-menu" ref={ref} role="menu" aria-label={`${ritual.title} actions`}>
      <button
        type="button"
        className="row-menu__item"
        role="menuitem"
        onClick={() => {
          onClose()
          onEdit()
        }}
        autoFocus
      >
        <Pencil size={14} />
        Edit ritual
      </button>
      <button type="button" className="row-menu__item" role="menuitem" onClick={() => void duplicate()}>
        <Copy size={14} />
        Duplicate
      </button>
      {mode === 'today' && !ritual.archivedAt && (
        <>
          <div className="row-menu__separator" />
          <span className="row-menu__label">Snooze reminder</span>
          <button
            type="button"
            className="row-menu__item"
            role="menuitem"
            onClick={() => void snooze('10m')}
          >
            <Clock3 size={14} />
            10 minutes
          </button>
          <button
            type="button"
            className="row-menu__item"
            role="menuitem"
            onClick={() => void snooze('1h')}
          >
            <Clock3 size={14} />
            One hour
          </button>
          <button
            type="button"
            className="row-menu__item"
            role="menuitem"
            onClick={() => void snooze('tomorrow')}
          >
            <Clock3 size={14} />
            Tomorrow
          </button>
          <div className="row-menu__separator" />
          <button
            type="button"
            className="row-menu__item"
            role="menuitem"
            onClick={() => void toggleSkip()}
          >
            {skipped ? <Undo2 size={14} /> : <CheckCircle2 size={14} />}
            {skipped ? 'Include again today' : 'Skip today'}
          </button>
        </>
      )}
      <div className="row-menu__separator" />
      <button type="button" className="row-menu__item" role="menuitem" onClick={() => void toggleArchive()}>
        {ritual.archivedAt ? <ArchiveRestore size={14} /> : <Archive size={14} />}
        {ritual.archivedAt ? 'Restore ritual' : 'Archive'}
      </button>
      <button
        type="button"
        className="row-menu__item row-menu__item--danger"
        role="menuitem"
        onClick={() => void remove()}
      >
        <Trash2 size={14} />
        Delete…
      </button>
    </div>
  )
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import type {
  AlarmInput,
  AlarmPatch,
  AlarmSnoozeOption,
  AppSnapshot,
  JournalInput,
  LibraryItemInput,
  LibraryItemPatch,
  OnboardingInput,
  RitualInput,
  RitualPatch,
  SettingsPatch,
  SnoozeOption,
  StashItemInput,
  StashItemPatch,
  TimeOfDay
} from '@shared/types'
import { toDateKey } from '@shared/date'
import type { AlarmFiredEvent, PickImageResult, ReminderFiredEvent } from '@shared/ipc'
import { useAppShortcuts } from '../lib/useAppShortcuts'
import { errorMessage } from '../lib/format'

export type ToastTone = 'default' | 'success' | 'error'

export interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

export interface ConfirmOptions {
  title: string
  body: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'default' | 'danger'
}

export interface EditorState {
  ritualId: string | null
  defaultTimeOfDay: TimeOfDay
}

interface QuickAddState {
  open: boolean
  section: TimeOfDay
}

interface AppContextValue {
  snapshot: AppSnapshot | null
  status: 'loading' | 'ready' | 'error'
  error: string | null
  now: Date
  today: string
  refresh: () => Promise<void>
  createRitual: (input: RitualInput) => Promise<void>
  updateRitual: (id: string, patch: RitualPatch) => Promise<void>
  duplicateRitual: (id: string) => Promise<void>
  archiveRitual: (id: string, archived: boolean) => Promise<void>
  deleteRitual: (id: string) => Promise<void>
  reorderRituals: (orderedIds: string[]) => Promise<void>
  toggleCompletion: (id: string, dateKey: string, completed: boolean) => Promise<void>
  skipRitual: (id: string, dateKey: string, skipped: boolean) => Promise<void>
  snoozeRitual: (id: string, dateKey: string, option: SnoozeOption) => Promise<void>
  saveJournal: (input: JournalInput) => Promise<void>
  deleteJournal: (dateKey: string) => Promise<void>
  createLibraryItem: (input: LibraryItemInput) => Promise<void>
  updateLibraryItem: (id: string, patch: LibraryItemPatch) => Promise<void>
  deleteLibraryItem: (id: string) => Promise<void>
  toggleLibraryPin: (id: string) => Promise<void>
  createStashItem: (input: StashItemInput) => Promise<void>
  updateStashItem: (id: string, patch: StashItemPatch) => Promise<void>
  deleteStashItem: (id: string) => Promise<void>
  markStashSeen: (id: string) => Promise<void>
  setStashBorrower: (id: string, borrower: string | null) => Promise<void>
  createAlarm: (input: AlarmInput) => Promise<void>
  updateAlarm: (id: string, patch: AlarmPatch) => Promise<void>
  deleteAlarm: (id: string) => Promise<void>
  toggleAlarm: (id: string, enabled: boolean) => Promise<void>
  snoozeAlarm: (id: string, option: AlarmSnoozeOption) => Promise<void>
  pickImage: () => Promise<PickImageResult>
  openExternal: (url: string) => Promise<void>
  updateSettings: (patch: SettingsPatch) => Promise<void>
  completeOnboarding: (input: OnboardingInput) => Promise<void>
  exportData: () => Promise<void>
  importData: () => Promise<void>
  resetData: () => Promise<void>
  revealDataFolder: () => Promise<void>
  notify: (message: string, tone?: ToastTone) => void
  toasts: ToastItem[]
  dismissToast: (id: number) => void
  requestConfirm: (options: ConfirmOptions) => Promise<boolean>
  confirm: ConfirmOptions | null
  resolveConfirm: (value: boolean) => void
  editor: EditorState | null
  openEditor: (ritualId?: string | null, defaultTimeOfDay?: TimeOfDay) => void
  closeEditor: () => void
  quickAdd: QuickAddState
  openQuickAdd: (section?: TimeOfDay) => void
  closeQuickAdd: () => void
  reminder: ReminderFiredEvent | null
  dismissReminder: () => void
  alarm: AlarmFiredEvent | null
  dismissAlarm: () => void
  highlightId: string | null
  setHighlightId: (id: string | null) => void
}

const AppContext = createContext<AppContextValue | null>(null)

function applyOptimisticCompletion(
  snapshot: AppSnapshot,
  id: string,
  dateKey: string,
  completed: boolean
): AppSnapshot {
  const index = snapshot.completions.findIndex(
    (record) => record.dateKey === dateKey && record.ritualId === id
  )
  const existing = index >= 0 ? snapshot.completions[index] : null
  let completions = [...snapshot.completions]
  if (completed) {
    const record = {
      dateKey,
      ritualId: id,
      completedAt: new Date().toISOString(),
      skipped: false,
      snoozedUntil: null
    }
    if (existing && index >= 0) completions[index] = record
    else completions.push(record)
  } else if (existing && index >= 0) {
    const cleared = {
      ...existing,
      completedAt: null,
      skipped: false,
      snoozedUntil: null
    }
    if (!cleared.skipped && !cleared.snoozedUntil) completions.splice(index, 1)
    else completions[index] = cleared
  }
  return { ...snapshot, completions }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(new Date())
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [confirm, setConfirm] = useState<ConfirmOptions | null>(null)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [quickAdd, setQuickAdd] = useState<QuickAddState>({
    open: false,
    section: 'morning'
  })
  const [reminder, setReminder] = useState<ReminderFiredEvent | null>(null)
  const [alarmQueue, setAlarmQueue] = useState<AlarmFiredEvent[]>([])
  const [highlightId, setHighlightId] = useState<string | null>(null)

  const snapshotRef = useRef<AppSnapshot | null>(null)
  useEffect(() => {
    snapshotRef.current = snapshot
  }, [snapshot])

  const toastTimer = useRef<Map<number, number>>(new Map())
  const toastId = useRef(0)
  const confirmResolver = useRef<((value: boolean) => void) | null>(null)
  const lastToday = useRef(toDateKey(new Date()))
  const today = toDateKey(now)

  const notify = useCallback((message: string, tone: ToastTone = 'default') => {
    const id = (toastId.current += 1)
    setToasts((current) => [...current.slice(-2), { id, message, tone }])
    const timer = window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id))
      toastTimer.current.delete(id)
    }, 4200)
    toastTimer.current.set(id, timer)
  }, [])

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimer.current.get(id)
    if (timer) window.clearTimeout(timer)
    toastTimer.current.delete(id)
    setToasts((current) => current.filter((item) => item.id !== id))
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await window.ritual.getSnapshot()
      setSnapshot(next)
      snapshotRef.current = next
      setStatus('ready')
      setError(null)
    } catch (loadError) {
      if (!snapshotRef.current) {
        setError(errorMessage(loadError))
        setStatus('error')
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void refresh().then(() => {
      if (cancelled) return
    })
    const offSnapshot = window.ritual.onSnapshot((next) => {
      setSnapshot(next)
      snapshotRef.current = next
      setStatus('ready')
      setError(null)
    })
    return () => {
      cancelled = true
      offSnapshot()
      for (const timer of toastTimer.current.values()) window.clearTimeout(timer)
      toastTimer.current.clear()
    }
  }, [refresh])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    const onFocus = (): void => {
      setNow(new Date())
      void refresh()
    }
    window.addEventListener('focus', onFocus)
    const onVisibility = (): void => {
      if (document.visibilityState === 'visible') onFocus()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [refresh])

  useEffect(() => {
    if (lastToday.current !== today) {
      lastToday.current = today
      void refresh()
    }
  }, [today, refresh])

  useEffect(() => {
    const offReminder = window.ritual.onReminderFired((event) => {
      setReminder(event)
    })
    const offAlarm = window.ritual.onAlarmFired((event) => {
      setAlarmQueue((current) =>
        current.some((item) => item.alarmId === event.alarmId && item.at === event.at)
          ? current
          : [...current, event]
      )
    })
    return () => {
      offReminder()
      offAlarm()
    }
  }, [])

  useEffect(() => {
    if (!reminder) return
    const timer = window.setTimeout(() => setReminder(null), 30_000)
    return () => window.clearTimeout(timer)
  }, [reminder])

  const run = useCallback(
    async <T,>(task: () => Promise<T>): Promise<T> => {
      try {
        return await task()
      } catch (taskError) {
        notify(errorMessage(taskError), 'error')
        throw taskError
      }
    },
    [notify]
  )

  const createRitual = useCallback(
    async (input: RitualInput) => {
      await run(async () => {
        const next = await window.ritual.createRitual(input)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const updateRitual = useCallback(
    async (id: string, patch: RitualPatch) => {
      await run(async () => {
        const next = await window.ritual.updateRitual(id, patch)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const duplicateRitual = useCallback(
    async (id: string) => {
      await run(async () => {
        const next = await window.ritual.duplicateRitual(id)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const archiveRitual = useCallback(
    async (id: string, archived: boolean) => {
      await run(async () => {
        const next = await window.ritual.archiveRitual(id, archived)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const deleteRitual = useCallback(
    async (id: string) => {
      await run(async () => {
        const next = await window.ritual.deleteRitual(id)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const reorderRituals = useCallback(
    async (orderedIds: string[]) => {
      await run(async () => {
        const next = await window.ritual.reorderRituals(orderedIds)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const toggleCompletion = useCallback(
    async (id: string, dateKey: string, completed: boolean) => {
      const previous = snapshotRef.current
      if (previous) {
        const optimistic = applyOptimisticCompletion(previous, id, dateKey, completed)
        setSnapshot(optimistic)
        snapshotRef.current = optimistic
      }
      try {
        const next = await window.ritual.toggleCompletion(id, dateKey, completed)
        setSnapshot(next)
        snapshotRef.current = next
      } catch (taskError) {
        if (previous) {
          setSnapshot(previous)
          snapshotRef.current = previous
        }
        notify(errorMessage(taskError), 'error')
        throw taskError
      }
    },
    [notify]
  )

  const skipRitual = useCallback(
    async (id: string, dateKey: string, skipped: boolean) => {
      await run(async () => {
        const next = await window.ritual.skipRitual(id, dateKey, skipped)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const snoozeRitual = useCallback(
    async (id: string, dateKey: string, option: SnoozeOption) => {
      await run(async () => {
        const next = await window.ritual.snoozeRitual(id, dateKey, option)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const saveJournal = useCallback(
    async (input: JournalInput) => {
      await run(async () => {
        const next = await window.ritual.saveJournal(input)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const deleteJournal = useCallback(
    async (dateKey: string) => {
      await run(async () => {
        const next = await window.ritual.deleteJournal(dateKey)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const createLibraryItem = useCallback(
    async (input: LibraryItemInput) => {
      await run(async () => {
        const next = await window.ritual.createLibraryItem(input)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const updateLibraryItem = useCallback(
    async (id: string, patch: LibraryItemPatch) => {
      await run(async () => {
        const next = await window.ritual.updateLibraryItem(id, patch)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const deleteLibraryItem = useCallback(
    async (id: string) => {
      await run(async () => {
        const next = await window.ritual.deleteLibraryItem(id)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const toggleLibraryPin = useCallback(
    async (id: string) => {
      await run(async () => {
        const next = await window.ritual.toggleLibraryPin(id)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const setStashBorrower = useCallback(
    async (id: string, borrower: string | null) => {
      await run(async () => {
        const next = await window.ritual.setStashBorrower(id, borrower)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const createStashItem = useCallback(
    async (input: StashItemInput) => {
      await run(async () => {
        const next = await window.ritual.createStashItem(input)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const updateStashItem = useCallback(
    async (id: string, patch: StashItemPatch) => {
      await run(async () => {
        const next = await window.ritual.updateStashItem(id, patch)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const deleteStashItem = useCallback(
    async (id: string) => {
      await run(async () => {
        const next = await window.ritual.deleteStashItem(id)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const markStashSeen = useCallback(
    async (id: string) => {
      await run(async () => {
        const next = await window.ritual.markStashSeen(id)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const createAlarm = useCallback(
    async (input: AlarmInput) => {
      await run(async () => {
        const next = await window.ritual.createAlarm(input)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const updateAlarm = useCallback(
    async (id: string, patch: AlarmPatch) => {
      await run(async () => {
        const next = await window.ritual.updateAlarm(id, patch)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const deleteAlarm = useCallback(
    async (id: string) => {
      await run(async () => {
        const next = await window.ritual.deleteAlarm(id)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const toggleAlarm = useCallback(
    async (id: string, enabled: boolean) => {
      await run(async () => {
        const next = await window.ritual.toggleAlarm(id, enabled)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const snoozeAlarm = useCallback(
    async (id: string, option: AlarmSnoozeOption) => {
      await run(async () => {
        const next = await window.ritual.snoozeAlarm(id, option)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const dismissAlarm = useCallback(() => {
    setAlarmQueue((current) => current.slice(1))
  }, [])

  const pickImage = useCallback(async (): Promise<PickImageResult> => {
    return run(() => window.ritual.pickImage())
  }, [run])

  const openExternal = useCallback(
    async (url: string) => {
      await run(async () => {
        await window.ritual.openExternal(url)
      })
    },
    [run]
  )

  const updateSettings = useCallback(
    async (patch: SettingsPatch) => {
      const previous = snapshotRef.current
      if (previous) {
        const optimistic: AppSnapshot = {
          ...previous,
          settings: {
            ...previous.settings,
            ...patch,
            quietHours: {
              ...previous.settings.quietHours,
              ...(patch.quietHours ?? {})
            }
          }
        }
        setSnapshot(optimistic)
        snapshotRef.current = optimistic
      }
      try {
        const next = await window.ritual.updateSettings(patch)
        setSnapshot(next)
        snapshotRef.current = next
      } catch (taskError) {
        if (previous) {
          setSnapshot(previous)
          snapshotRef.current = previous
        }
        notify(errorMessage(taskError), 'error')
        throw taskError
      }
    },
    [notify]
  )

  const completeOnboarding = useCallback(
    async (input: OnboardingInput) => {
      await run(async () => {
        const next = await window.ritual.completeOnboarding(input)
        setSnapshot(next)
        snapshotRef.current = next
      })
    },
    [run]
  )

  const exportData = useCallback(async () => {
    await run(async () => {
      const result = await window.ritual.exportData()
      if (!result.canceled) notify('Your data has been exported.', 'success')
    })
  }, [notify, run])

  const importData = useCallback(async () => {
    await run(async () => {
      const result = await window.ritual.importData()
      if (!result.canceled && result.snapshot) {
        setSnapshot(result.snapshot)
        snapshotRef.current = result.snapshot
        notify('Your data has been imported and backed up.', 'success')
      }
    })
  }, [notify, run])

  const resetData = useCallback(async () => {
    await run(async () => {
      const next = await window.ritual.resetData()
      setSnapshot(next)
      snapshotRef.current = next
      notify('Ritual has been reset. A safety backup was kept.', 'success')
    })
  }, [notify, run])

  const revealDataFolder = useCallback(async () => {
    await run(async () => {
      await window.ritual.revealDataFolder()
    })
  }, [run])

  const requestConfirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    confirmResolver.current?.(false)
    return new Promise<boolean>((resolve) => {
      confirmResolver.current = resolve
      setConfirm(options)
    })
  }, [])

  const resolveConfirm = useCallback((value: boolean) => {
    confirmResolver.current?.(value)
    confirmResolver.current = null
    setConfirm(null)
  }, [])

  const openEditor = useCallback(
    (ritualId: string | null = null, defaultTimeOfDay: TimeOfDay = 'morning') => {
      setEditor({ ritualId, defaultTimeOfDay })
    },
    []
  )
  const closeEditor = useCallback(() => setEditor(null), [])
  const openQuickAdd = useCallback((section: TimeOfDay = 'morning') => {
    setQuickAdd({ open: true, section })
  }, [])
  const closeQuickAdd = useCallback(() => setQuickAdd((current) => ({ ...current, open: false })), [])

  useAppShortcuts({
    onQuickAdd: () => openQuickAdd(),
    onEscape: () => {
      if (confirm) resolveConfirm(false)
      else if (editor) closeEditor()
      else if (quickAdd.open) closeQuickAdd()
      else if (reminder) setReminder(null)
    }
  })

  const value = useMemo<AppContextValue>(
    () => ({
      snapshot,
      status,
      error,
      now,
      today,
      refresh,
      createRitual,
      updateRitual,
      duplicateRitual,
      archiveRitual,
      deleteRitual,
      reorderRituals,
      toggleCompletion,
      skipRitual,
      snoozeRitual,
      saveJournal,
      deleteJournal,
      createLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      toggleLibraryPin,
      createStashItem,
      updateStashItem,
      deleteStashItem,
      markStashSeen,
      setStashBorrower,
      createAlarm,
      updateAlarm,
      deleteAlarm,
      toggleAlarm,
      snoozeAlarm,
      pickImage,
      openExternal,
      updateSettings,
      completeOnboarding,
      exportData,
      importData,
      resetData,
      revealDataFolder,
      notify,
      toasts,
      dismissToast,
      requestConfirm,
      confirm,
      resolveConfirm,
      editor,
      openEditor,
      closeEditor,
      quickAdd,
      openQuickAdd,
      closeQuickAdd,
      reminder,
      dismissReminder: () => setReminder(null),
      alarm: alarmQueue[0] ?? null,
      dismissAlarm,
      highlightId,
      setHighlightId
    }),
    [
      snapshot,
      status,
      error,
      now,
      today,
      refresh,
      createRitual,
      updateRitual,
      duplicateRitual,
      archiveRitual,
      deleteRitual,
      reorderRituals,
      toggleCompletion,
      skipRitual,
      snoozeRitual,
      saveJournal,
      deleteJournal,
      createLibraryItem,
      updateLibraryItem,
      deleteLibraryItem,
      toggleLibraryPin,
      createStashItem,
      updateStashItem,
      deleteStashItem,
      markStashSeen,
      setStashBorrower,
      createAlarm,
      updateAlarm,
      deleteAlarm,
      toggleAlarm,
      snoozeAlarm,
      pickImage,
      openExternal,
      updateSettings,
      completeOnboarding,
      exportData,
      importData,
      resetData,
      revealDataFolder,
      notify,
      toasts,
      dismissToast,
      requestConfirm,
      confirm,
      resolveConfirm,
      editor,
      openEditor,
      closeEditor,
      quickAdd,
      openQuickAdd,
      closeQuickAdd,
      reminder,
      alarmQueue,
      dismissAlarm,
      highlightId
    ]
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used inside AppProvider')
  return value
}

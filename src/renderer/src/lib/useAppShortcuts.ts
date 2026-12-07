import { useEffect } from 'react'

interface ShortcutOptions {
  onQuickAdd: () => void
  onEscape: () => void
}

export function useAppShortcuts({ onQuickAdd, onEscape }: ShortcutOptions): void {
  useEffect(() => {
    const handle = (event: KeyboardEvent): void => {
      const mod = event.metaKey || event.ctrlKey
      if (mod && !event.altKey && event.key.toLowerCase() === 'n') {
        event.preventDefault()
        onQuickAdd()
        return
      }
      if (event.key === 'Escape' && !event.defaultPrevented) {
        onEscape()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [onQuickAdd, onEscape])
}

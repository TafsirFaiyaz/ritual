import type { RitualBridge } from '@shared/ipc'

declare global {
  interface Window {
    ritual: RitualBridge
  }
}

export {}

import type { LoomApi } from '../shared/types'

declare global {
  interface Window {
    loom: LoomApi
  }
}

export {}

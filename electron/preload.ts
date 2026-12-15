import { contextBridge, ipcRenderer } from 'electron'
import type { ApplyRequest, ApplyResult, AppState, LoomApi } from '../shared/types'

const api: LoomApi = {
  getState: () => ipcRenderer.invoke('loom:get-state') as Promise<AppState>,
  refresh: () => ipcRenderer.invoke('loom:refresh') as Promise<AppState>,
  apply: (request: ApplyRequest) => ipcRenderer.invoke('loom:apply', request) as Promise<ApplyResult>,
  onState: (listener) => {
    const wrapped = (event: unknown, state: AppState) => {
      void event
      listener(state)
    }
    ipcRenderer.on('loom:state', wrapped)
    return () => {
      ipcRenderer.removeListener('loom:state', wrapped)
    }
  },
}

contextBridge.exposeInMainWorld('loom', api)

import { useEffect, useRef, useState } from 'react'
import { DEFAULT_LOOK, type AppState, type Look, type PartTarget } from '../shared/types'
import { ControlDeck } from './components/ControlDeck'
import { DeviceList } from './components/DeviceList'
import { DeviceStage } from './components/DeviceStage'
import { EmptyState } from './components/EmptyState'
import { PartPicker } from './components/PartPicker'

export function App() {
  const [ready, setReady] = useState(false)
  const [state, setState] = useState<AppState>({ connected: false, devices: [] })
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [look, setLook] = useState<Look>(DEFAULT_LOOK)
  const [part, setPart] = useState<PartTarget>({ scope: 'device' })
  const [banner, setBanner] = useState('')
  const [busy, setBusy] = useState(false)
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const selectedRef = useRef<number | null>(null)
  const partRef = useRef<PartTarget>({ scope: 'device' })
  const timer = useRef<number | null>(null)
  selectedRef.current = selectedId
  partRef.current = part

  useEffect(() => {
    let seen = false
    const stop = window.loom.onState((next) => {
      seen = true
      setReady(true)
      setState(next)
    })
    void window.loom.getState().then((next) => {
      if (!seen) {
        setReady(true)
        setState(next)
      }
    })
    return stop
  }, [])

  useEffect(() => {
    setSelectedId((current) => {
      if (state.devices.length === 0) return null
      if (current !== null && state.devices.some((device) => device.id === current)) return current
      return state.devices[0]?.id ?? null
    })
  }, [state.devices])

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [selectedId])

  const selected =
    state.devices.find((device) => device.id === selectedId) ?? state.devices[0] ?? null
  const studio = ready && state.connected ? selected : null

  useEffect(() => {
    setPart({ scope: 'device' })
  }, [selected?.id])

  function pushLook(next: Look, immediate: boolean) {
    setLook(next)
    setApplied(false)
    const deviceId = selectedRef.current
    if (deviceId === null) return
    if (timer.current !== null) window.clearTimeout(timer.current)
    const send = () => {
      timer.current = null
      void window.loom.apply({ all: false, deviceId, look: next, part: partRef.current }).then((result) => {
        setBanner(result.ok ? '' : result.message)
      })
    }
    if (immediate) send()
    else timer.current = window.setTimeout(send, 120)
  }

  function selectPart(next: PartTarget) {
    setPart(next)
    setApplied(false)
    const deviceId = selectedRef.current
    if (deviceId === null) return
    if (timer.current !== null) window.clearTimeout(timer.current)
    void window.loom.apply({ all: false, deviceId, look, part: next }).then((result) => {
      setBanner(result.ok ? '' : result.message)
    })
  }

  async function refresh() {
    setBusy(true)
    const next = await window.loom.refresh()
    setState(next)
    setReady(true)
    setBusy(false)
  }

  async function applyAll() {
    if (timer.current !== null) window.clearTimeout(timer.current)
    setApplying(true)
    setApplied(false)
    const result = await window.loom.apply({ all: true, deviceId: selectedRef.current, look })
    setApplying(false)
    if (!result.ok) {
      setBanner(result.message)
      return
    }
    setBanner('')
    setApplied(true)
    window.setTimeout(() => setApplied(false), 1400)
  }

  const variant = !ready ? 'checking' : !state.connected ? 'offline' : 'empty'

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="word">LOOM</span>
          <span className="rule" />
        </div>
        <div className="top-actions">
          <button
            type="button"
            className={state.connected ? 'pill on' : 'pill'}
            onClick={() => void refresh()}
            aria-label="Check OpenRGB"
          >
            <span className="dot" />
            {busy ? 'Checking' : 'OpenRGB'}
          </button>
          <button
            type="button"
            className="apply"
            disabled={!studio || applying}
            onClick={() => void applyAll()}
          >
            {applying ? 'Applying…' : applied ? 'Applied' : 'Apply to all devices'}
          </button>
        </div>
      </header>
      {studio ? (
        <div className="workspace">
          <DeviceList devices={state.devices} selectedId={studio.id} onSelect={setSelectedId} />
          <main className="stage">
            <DeviceStage device={studio} look={look} part={part} />
            <ControlDeck
              look={look}
              disabled={applying}
              message={banner}
              onLook={pushLook}
              partSlot={<PartPicker device={studio} part={part} onSelect={selectPart} />}
            />
          </main>
        </div>
      ) : (
        <EmptyState variant={variant} busy={busy} onRetry={() => void refresh()} />
      )}
    </div>
  )
}

import { brandFor } from '../shared/brands'
import { cycleDurationMs, frameColors, planEffect } from '../shared/effects'
import {
  LED_PICK_LIMIT,
  deviceTypeFromCode,
  deviceTypeLabel,
  type ApplyRequest,
  type ApplyResult,
  type AppState,
  type DeviceView,
  type EffectId,
  type LedView,
  type Look,
  type PartTarget,
  type RGB,
  type ZoneView,
} from '../shared/types'
import { OpenRGBClient, type LiveController } from './openrgb/client'

const EFFECTS: readonly EffectId[] = ['static', 'breathing', 'rainbow', 'wave', 'off']

interface Animation {
  part: PartTarget
  ledCount: number
  phase: number
  last: number
}

function byte(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.max(0, Math.min(255, Math.round(value)))
}

function percent(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function parseApply(raw: unknown): ApplyRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const body = raw as { all?: unknown; deviceId?: unknown; look?: unknown }
  if (typeof body.all !== 'boolean') return null
  let deviceId: number | null = null
  if (!body.all) {
    if (typeof body.deviceId !== 'number' || !Number.isInteger(body.deviceId) || body.deviceId < 0) return null
    deviceId = body.deviceId
  }
  if (!body.look || typeof body.look !== 'object') return null
  const look = body.look as { effect?: unknown; color?: unknown; brightness?: unknown; speed?: unknown }
  if (typeof look.effect !== 'string' || !EFFECTS.includes(look.effect as EffectId)) return null
  if (!look.color || typeof look.color !== 'object') return null
  const color = look.color as { r?: unknown; g?: unknown; b?: unknown }
  const r = byte(color.r)
  const g = byte(color.g)
  const b = byte(color.b)
  const brightness = percent(look.brightness)
  const speed = percent(look.speed)
  if (r === null || g === null || b === null || brightness === null || speed === null) return null
  const part = parsePart((body as { part?: unknown }).part)
  if (!part) return null
  return {
    all: body.all,
    deviceId,
    look: {
      effect: look.effect as EffectId,
      color: { r, g, b },
      brightness,
      speed,
    },
    part,
  }
}

function parsePart(value: unknown): PartTarget | null {
  if (value === undefined) return { scope: 'device' }
  if (!value || typeof value !== 'object') return null
  const part = value as { scope?: unknown; zoneIndex?: unknown; ledIndex?: unknown }
  if (part.scope === 'device') return { scope: 'device' }
  if (part.scope === 'zone' && integerAtLeastZero(part.zoneIndex)) {
    return { scope: 'zone', zoneIndex: part.zoneIndex }
  }
  if (part.scope === 'led' && integerAtLeastZero(part.zoneIndex) && integerAtLeastZero(part.ledIndex)) {
    return { scope: 'led', zoneIndex: part.zoneIndex, ledIndex: part.ledIndex }
  }
  return null
}

function integerAtLeastZero(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function zoneStart(device: LiveController, zoneIndex: number): number {
  let start = 0
  for (let index = 0; index < zoneIndex; index += 1) {
    start += device.zones[index]?.ledsCount ?? 0
  }
  return start
}

function partLedCount(device: LiveController, part: PartTarget): number {
  const total = device.leds.length || device.colors.length
  switch (part.scope) {
    case 'device':
      return total
    case 'zone':
      return device.zones[part.zoneIndex]?.ledsCount ?? 0
    case 'led':
      return 1
    default: {
      const never: never = part
      return never
    }
  }
}

function zonesFor(device: LiveController): ZoneView[] {
  let cursor = 0
  return device.zones.map((zone, index) => {
    const start = cursor
    cursor += zone.ledsCount
    const leds: LedView[] =
      zone.ledsCount > 0 && zone.ledsCount <= LED_PICK_LIMIT
        ? Array.from({ length: zone.ledsCount }, (_, offset) => {
            const ledIndex = start + offset
            const name = device.leds[ledIndex]?.name.trim() || `LED ${offset + 1}`
            return { index: ledIndex, name }
          })
        : []
    return {
      index,
      name: zone.name.trim() || `Zone ${index + 1}`,
      ledCount: zone.ledsCount,
      leds,
    }
  })
}

function partFits(device: LiveController, part: PartTarget): boolean {
  const ledCount = device.leds.length || device.colors.length
  switch (part.scope) {
    case 'device':
      return true
    case 'zone':
      return device.zones[part.zoneIndex] !== undefined
    case 'led': {
      const zone = device.zones[part.zoneIndex]
      if (!zone || part.ledIndex >= ledCount) return false
      const start = zoneStart(device, part.zoneIndex)
      return part.ledIndex >= start && part.ledIndex < start + zone.ledsCount
    }
    default: {
      const never: never = part
      return never
    }
  }
}

export class LoomService {
  private readonly client: OpenRGBClient
  private controllers: LiveController[] = []
  private connected = false
  private state: AppState = { connected: false, devices: [] }
  private listeners = new Set<(state: AppState) => void>()
  private tail: Promise<void> = Promise.resolve()
  private poll: NodeJS.Timeout | null = null
  private ticker: NodeJS.Timeout | null = null
  private ticking = false
  private animated = new Map<number, Animation>()
  private looks = new Map<number, Look>()
  private listRefreshQueued = false

  constructor(client = new OpenRGBClient()) {
    this.client = client
    this.client.onDisconnect = () => {
      if (!this.connected && this.controllers.length === 0) return
      this.connected = false
      this.controllers = []
      this.stopAnimations()
      this.publish()
    }
    this.client.onDeviceListUpdated = () => {
      if (this.listRefreshQueued) return
      this.listRefreshQueued = true
      setTimeout(() => {
        this.listRefreshQueued = false
        void this.refresh()
      }, 200)
    }
  }

  start(): void {
    if (this.poll) return
    void this.refresh()
    this.poll = setInterval(() => {
      if (!this.client.connected) void this.refresh()
    }, 2000)
  }

  stop(): void {
    if (this.poll) clearInterval(this.poll)
    this.poll = null
    this.stopAnimations()
    this.client.disconnect()
  }

  onState(listener: (state: AppState) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getState(): AppState {
    return this.state
  }

  refresh(): Promise<AppState> {
    return this.exclusive(async () => {
      try {
        this.controllers = await this.client.connectAndList()
        this.connected = true
        this.dropMissingAnimations()
      } catch {
        this.controllers = []
        this.connected = false
        this.stopAnimations()
        this.client.disconnect()
      }
      return this.publish()
    })
  }

  apply(request: ApplyRequest): Promise<ApplyResult> {
    return this.exclusive(async () => {
      if (!this.client.connected) {
        return { ok: false, message: 'OpenRGB is not running.' }
      }
      const targets = request.all
        ? this.controllers.slice()
        : this.controllers.filter((device) => device.id === request.deviceId)
      if (targets.length === 0) {
        return {
          ok: false,
          message: request.all ? 'No devices to update.' : 'That device is no longer available.',
        }
      }
      const part: PartTarget = request.all ? { scope: 'device' } : (request.part ?? { scope: 'device' })
      if (!request.all && targets[0] && !partFits(targets[0], part)) {
        return { ok: false, message: 'That part is no longer available.' }
      }
      let failed = 0
      for (const device of targets) {
        try {
          await this.applyController(device, request.look, part)
        } catch {
          failed += 1
          if (!this.client.connected) break
        }
      }
      if (failed === targets.length) {
        return { ok: false, message: 'Could not reach OpenRGB. Start the SDK server and check again.' }
      }
      if (failed > 0) {
        return {
          ok: false,
          message: `Updated ${targets.length - failed} devices. ${failed} failed.`,
        }
      }
      return { ok: true, message: '' }
    })
  }

  private async applyController(device: LiveController, look: Look, part: PartTarget): Promise<void> {
    const ledCount = partLedCount(device, part)
    this.looks.set(device.id, look)
    if (part.scope === 'device') {
      const plan = planEffect({ modes: device.modes, ledCount, look })
      if (plan.kind === 'hardware') {
        this.animated.delete(device.id)
        this.stopTickerIfIdle()
        await this.client.updateMode(device.id, plan.mode)
        return
      }
    }

    await this.client.setCustomMode(device.id)
    const animate =
      part.scope !== 'device'
        ? look.effect === 'breathing' || look.effect === 'rainbow' || look.effect === 'wave'
        : planEffect({ modes: device.modes, ledCount, look }).kind === 'software' &&
          (look.effect === 'breathing' || look.effect === 'rainbow' || look.effect === 'wave')
    if (ledCount <= 0) {
      this.animated.delete(device.id)
      this.stopTickerIfIdle()
      return
    }
    if (animate) {
      const existing = this.animated.get(device.id)
      this.animated.set(device.id, {
        part,
        ledCount,
        phase: existing?.phase ?? 0,
        last: Date.now(),
      })
      this.ensureTicker()
    } else {
      this.animated.delete(device.id)
      this.stopTickerIfIdle()
    }
    const phase = this.animated.get(device.id)?.phase ?? 0
    const colors = frameColors(look.effect, look.color, look.brightness, ledCount, phase)
    await this.pushColors(device.id, part, colors)
  }

  private async pushColors(deviceId: number, part: PartTarget, colors: RGB[]): Promise<void> {
    switch (part.scope) {
      case 'device':
        await this.client.updateLeds(deviceId, colors)
        return
      case 'zone':
        await this.client.updateZoneLeds(deviceId, part.zoneIndex, colors)
        return
      case 'led': {
        const color = colors[0] ?? { r: 0, g: 0, b: 0 }
        await this.client.updateSingleLed(deviceId, part.ledIndex, color)
        return
      }
      default: {
        const never: never = part
        throw new Error(`Unknown part ${String(never)}`)
      }
    }
  }

  private ensureTicker(): void {
    if (this.ticker || this.animated.size === 0) return
    this.ticker = setInterval(() => {
      void this.tick()
    }, 50)
  }

  private stopTickerIfIdle(): void {
    if (this.animated.size > 0 || !this.ticker) return
    clearInterval(this.ticker)
    this.ticker = null
  }

  private stopAnimations(): void {
    this.animated.clear()
    this.looks.clear()
    if (this.ticker) clearInterval(this.ticker)
    this.ticker = null
  }

  private dropMissingAnimations(): void {
    const live = new Set(this.controllers.map((device) => device.id))
    for (const id of this.animated.keys()) {
      if (!live.has(id)) this.animated.delete(id)
    }
    this.stopTickerIfIdle()
  }

  private async tick(): Promise<void> {
    if (this.ticking || this.animated.size === 0) return
    this.ticking = true
    try {
      const now = Date.now()
      for (const [id, animation] of this.animated) {
        const look = this.looks.get(id)
        if (!look) continue
        const elapsed = now - animation.last
        animation.last = now
        animation.phase = (animation.phase + elapsed / cycleDurationMs(look.speed)) % 1
        const colors: RGB[] = frameColors(
          look.effect,
          look.color,
          look.brightness,
          animation.ledCount,
          animation.phase,
        )
        await this.pushColors(id, animation.part, colors)
      }
    } catch {
      if (!this.client.connected) this.stopAnimations()
    } finally {
      this.ticking = false
    }
  }

  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const job = this.tail.then(fn, fn)
    this.tail = job.then(
      () => undefined,
      () => undefined,
    )
    return job
  }

  private publish(): AppState {
    const devices: DeviceView[] = this.connected
      ? this.controllers.map((device) => {
          const type = deviceTypeFromCode(device.type)
          const name = device.name.trim() || `${device.vendor} ${deviceTypeLabel(type)}`.trim() || 'Device'
          return {
            id: device.id,
            name,
            vendor: device.vendor,
            type,
            typeLabel: deviceTypeLabel(type),
            brand: brandFor(device.vendor, device.name),
            ledCount: device.leds.length || device.colors.length,
            zones: zonesFor(device),
          }
        })
      : []
    this.state = { connected: this.connected, devices }
    for (const listener of this.listeners) listener(this.state)
    return this.state
  }
}

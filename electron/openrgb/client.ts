import net from 'node:net'
import type { ModeInfo, RGB } from '../../shared/types'
import {
  CLIENT_PROTOCOL_VERSION,
  PacketId,
  encodePacket,
  encodeUpdateLeds,
  encodeUpdateMode,
  encodeUpdateSingleLed,
  encodeUpdateZoneLeds,
  parseController,
  takePacket,
  u32,
  type Controller,
  type RawPacket,
} from './protocol'

export interface OpenRGBOptions {
  host?: string
  port?: number
  versionTimeoutMs?: number
  connectTimeoutMs?: number
  requestTimeoutMs?: number
}

interface Waiter {
  id: number
  devId?: number
  resolve: (packet: RawPacket) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

export interface LiveController extends Controller {
  id: number
}

const CLIENT_NAME = Buffer.from('LOOM\0', 'utf8')

export class OpenRGBClient {
  readonly host: string
  readonly port: number
  private readonly versionTimeoutMs: number
  private readonly connectTimeoutMs: number
  private readonly requestTimeoutMs: number
  private socket: net.Socket | null = null
  private buffer: Buffer = Buffer.alloc(0)
  private inbox: RawPacket[] = []
  private waiters: Waiter[] = []
  private tail: Promise<unknown> = Promise.resolve()
  private protocolVersion = 0

  onDisconnect: (() => void) | null = null
  onDeviceListUpdated: (() => void) | null = null

  constructor(options: OpenRGBOptions = {}) {
    this.host = options.host ?? '127.0.0.1'
    this.port = options.port ?? 6742
    this.versionTimeoutMs = options.versionTimeoutMs ?? 800
    this.connectTimeoutMs = options.connectTimeoutMs ?? 1500
    this.requestTimeoutMs = options.requestTimeoutMs ?? 4000
  }

  get connected(): boolean {
    return this.socket !== null && !this.socket.destroyed
  }

  get protocol(): number {
    return this.protocolVersion
  }

  disconnect(): void {
    const socket = this.socket
    this.socket = null
    this.buffer = Buffer.alloc(0)
    this.inbox = []
    this.failWaiters(new Error('OpenRGB disconnected'))
    if (socket && !socket.destroyed) socket.destroy()
  }

  connectAndList(): Promise<LiveController[]> {
    return this.run(async () => {
      if (!this.connected) await this.handshake()
      return this.fetchDevices()
    })
  }

  updateMode(deviceId: number, mode: ModeInfo): Promise<void> {
    return this.run(async () => {
      this.assertConnected()
      await this.write(encodePacket(deviceId, PacketId.UpdateMode, encodeUpdateMode(this.protocolVersion, mode)))
    })
  }

  updateLeds(deviceId: number, colors: RGB[]): Promise<void> {
    return this.run(async () => {
      this.assertConnected()
      await this.write(encodePacket(deviceId, PacketId.UpdateLeds, encodeUpdateLeds(colors)))
    })
  }

  updateZoneLeds(deviceId: number, zoneIndex: number, colors: RGB[]): Promise<void> {
    return this.run(async () => {
      this.assertConnected()
      await this.write(
        encodePacket(deviceId, PacketId.UpdateZoneLeds, encodeUpdateZoneLeds(zoneIndex, colors)),
      )
    })
  }

  updateSingleLed(deviceId: number, ledIndex: number, color: RGB): Promise<void> {
    return this.run(async () => {
      this.assertConnected()
      await this.write(encodePacket(deviceId, PacketId.UpdateSingleLed, encodeUpdateSingleLed(ledIndex, color)))
    })
  }

  setCustomMode(deviceId: number): Promise<void> {
    return this.run(async () => {
      this.assertConnected()
      await this.write(encodePacket(deviceId, PacketId.SetCustomMode, Buffer.alloc(0)))
    })
  }

  private assertConnected(): void {
    if (!this.connected) throw new Error('OpenRGB is not running')
  }

  private run<T>(fn: () => Promise<T>): Promise<T> {
    const job = this.tail.then(fn, fn)
    this.tail = job.then(
      () => undefined,
      () => undefined,
    )
    return job
  }

  private async handshake(): Promise<void> {
    await this.openSocket()
    this.protocolVersion = 0
    try {
      await this.write(encodePacket(0, PacketId.RequestProtocolVersion, u32(CLIENT_PROTOCOL_VERSION)))
      const reply = await this.waitFor(PacketId.RequestProtocolVersion, undefined, this.versionTimeoutMs)
      const serverVersion = reply.payload.length >= 4 ? reply.payload.readUInt32LE(0) : 0
      this.protocolVersion = Math.min(CLIENT_PROTOCOL_VERSION, serverVersion)
    } catch {
      this.protocolVersion = 0
      this.inbox = this.inbox.filter((packet) => packet.id !== PacketId.RequestProtocolVersion)
    }
    await this.write(encodePacket(0, PacketId.SetClientName, CLIENT_NAME))
  }

  private async fetchDevices(): Promise<LiveController[]> {
    await this.write(encodePacket(0, PacketId.RequestControllerCount, Buffer.alloc(0)))
    const countPacket = await this.waitFor(PacketId.RequestControllerCount)
    if (countPacket.payload.length < 4) throw new Error('OpenRGB device count was empty')
    const count = countPacket.payload.readUInt32LE(0)
    if (count > 512) throw new Error('OpenRGB reported an unexpected device count')
    const devices: LiveController[] = []
    for (let id = 0; id < count; id += 1) {
      const request = this.protocolVersion === 0 ? Buffer.alloc(0) : u32(this.protocolVersion)
      await this.write(encodePacket(id, PacketId.RequestControllerData, request))
      const data = await this.waitFor(PacketId.RequestControllerData, id)
      devices.push({ ...parseController(data.payload, this.protocolVersion), id })
    }
    return devices
  }

  private openSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: this.host, port: this.port })
      socket.setNoDelay(true)
      let settled = false
      const timer = setTimeout(() => fail(new Error('OpenRGB connection timed out')), this.connectTimeoutMs)
      const fail = (error: Error) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        socket.removeListener('connect', ok)
        socket.destroy()
        reject(error)
      }
      const ok = () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        socket.removeListener('error', fail)
        this.attach(socket)
        resolve()
      }
      socket.once('error', fail)
      socket.once('connect', ok)
    })
  }

  private attach(socket: net.Socket): void {
    this.socket = socket
    this.buffer = Buffer.alloc(0)
    socket.on('data', (chunk: Buffer) => {
      this.buffer = Buffer.concat([this.buffer, chunk])
      try {
        for (;;) {
          const next = takePacket(this.buffer)
          if (!next) break
          this.buffer = next.rest
          this.pushPacket(next.packet)
        }
      } catch (error) {
        this.disconnect()
        this.onDisconnect?.()
        this.failWaiters(error instanceof Error ? error : new Error('OpenRGB protocol error'))
      }
    })
    socket.on('error', () => {
      /* The close handler reports the disconnect. */
    })
    socket.on('close', () => {
      if (this.socket !== socket) return
      this.socket = null
      this.buffer = Buffer.alloc(0)
      this.failWaiters(new Error('OpenRGB disconnected'))
      this.onDisconnect?.()
    })
  }

  private pushPacket(packet: RawPacket): void {
    if (packet.id === PacketId.DeviceListUpdated) {
      this.onDeviceListUpdated?.()
      return
    }
    const waiterIndex = this.waiters.findIndex(
      (waiter) => waiter.id === packet.id && (waiter.devId === undefined || waiter.devId === packet.devId),
    )
    if (waiterIndex >= 0) {
      const [waiter] = this.waiters.splice(waiterIndex, 1)
      if (waiter) {
        clearTimeout(waiter.timer)
        waiter.resolve(packet)
      }
      return
    }
    if (
      packet.id === PacketId.RequestControllerCount ||
      packet.id === PacketId.RequestControllerData ||
      packet.id === PacketId.RequestProtocolVersion
    ) {
      this.inbox.push(packet)
    }
  }

  private waitFor(id: number, devId?: number, timeoutMs = this.requestTimeoutMs): Promise<RawPacket> {
    const existing = this.inbox.findIndex(
      (packet) => packet.id === id && (devId === undefined || packet.devId === devId),
    )
    if (existing >= 0) {
      const [packet] = this.inbox.splice(existing, 1)
      if (packet) return Promise.resolve(packet)
    }
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        id,
        devId,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((item) => item !== waiter)
          reject(new Error('OpenRGB timed out'))
        }, timeoutMs),
      }
      this.waiters.push(waiter)
    })
  }

  private failWaiters(error: Error): void {
    const pending = this.waiters
    this.waiters = []
    for (const waiter of pending) {
      clearTimeout(waiter.timer)
      waiter.reject(error)
    }
  }

  private write(payload: Buffer): Promise<void> {
    const socket = this.socket
    if (!socket) return Promise.reject(new Error('OpenRGB is not running'))
    return new Promise((resolve, reject) => {
      socket.write(payload, (error) => {
        if (error) reject(error)
        else resolve()
      })
    })
  }
}

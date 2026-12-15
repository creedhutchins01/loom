import { afterEach, describe, expect, it } from 'vitest'
import type { CapturedPacket } from './support/mock-openrgb'

async function waitForPacket(packets: CapturedPacket[], test: (packet: CapturedPacket) => boolean): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < 800) {
    if (packets.some(test)) return
    await new Promise((resolve) => setTimeout(resolve, 15))
  }
  throw new Error(`missing packet, saw ${packets.map((packet) => packet.id).join(',')}`)
}
import { OpenRGBClient } from '../electron/openrgb/client'
import { LoomService } from '../electron/service'
import { ModeFlag } from '../shared/types'
import { colorFlags, controller, mode } from './support/devices'
import { startMock } from './support/mock-openrgb'

const keyboard = controller({
  type: 5,
  name: 'K100 RGB',
  vendor: 'Corsair',
  leds: [{ name: 'A', value: 0 }],
  colors: [{ r: 0, g: 0, b: 0 }],
  modes: [
    mode('Direct', ModeFlag.HasPerLedColor, { index: 0 }),
    mode('Static', colorFlags, {
      index: 1,
      speedMin: 1,
      speedMax: 10,
      brightnessMin: 0,
      brightnessMax: 100,
      colorsMin: 1,
      colorsMax: 1,
      colors: [{ r: 0, g: 0, b: 0 }],
    }),
    mode('Off', 0, { index: 2 }),
  ],
})

const strip = controller({
  type: 4,
  name: 'Strimer',
  vendor: 'Lian Li',
  leds: [
    { name: '1', value: 0 },
    { name: '2', value: 0 },
    { name: '3', value: 0 },
    { name: '4', value: 0 },
  ],
  colors: [
    { r: 0, g: 0, b: 0 },
    { r: 0, g: 0, b: 0 },
    { r: 0, g: 0, b: 0 },
    { r: 0, g: 0, b: 0 },
  ],
  modes: [mode('Direct', ModeFlag.HasPerLedColor)],
})

describe('OpenRGB client', () => {
  const closers: Array<() => Promise<void>> = []

  afterEach(async () => {
    while (closers.length > 0) {
      const close = closers.pop()
      if (close) await close()
    }
  })

  it('negotiates down to protocol 5 and lists devices', async () => {
    const mock = await startMock({ serverProtocol: 6, devices: [keyboard, strip] })
    closers.push(mock.close)
    const client = new OpenRGBClient({ port: mock.port, versionTimeoutMs: 300, connectTimeoutMs: 500 })
    closers.push(async () => {
      client.disconnect()
    })
    const devices = await client.connectAndList()
    expect(client.protocol).toBe(5)
    expect(devices.map((device) => device.name)).toEqual(['K100 RGB', 'Strimer'])
    expect(devices[0]?.vendor).toBe('Corsair')
    expect(mock.packets.some((packet) => packet.id === 50 && packet.payload.toString('utf8') === 'LOOM\0')).toBe(true)
    client.disconnect()
  })

  it('treats a server that ignores the version request as protocol 0', async () => {
    const mock = await startMock({ replyToVersion: false, devices: [keyboard] })
    closers.push(mock.close)
    const client = new OpenRGBClient({ port: mock.port, versionTimeoutMs: 80, connectTimeoutMs: 500 })
    closers.push(async () => {
      client.disconnect()
    })
    const devices = await client.connectAndList()
    expect(client.protocol).toBe(0)
    expect(devices[0]?.name).toBe('K100 RGB')
    expect(devices[0]?.vendor).toBe('')
    client.disconnect()
  })

  it('reports a closed port as disconnected', async () => {
    const client = new OpenRGBClient({ port: 1, connectTimeoutMs: 300, versionTimeoutMs: 50 })
    await expect(client.connectAndList()).rejects.toThrow()
    expect(client.connected).toBe(false)
  })
})

describe('lighting service', () => {
  it('applies a hardware mode and a software wave', async () => {
    const mock = await startMock({ devices: [keyboard, strip] })
    const client = new OpenRGBClient({ port: mock.port, versionTimeoutMs: 300, connectTimeoutMs: 500 })
    const service = new LoomService(client)
    try {
      const state = await service.refresh()
      expect(state.connected).toBe(true)
      expect(state.devices.map((device) => device.brand)).toEqual(['corsair', 'other'])
      expect(state.devices.map((device) => device.typeLabel)).toEqual(['Keyboard', 'Light strip'])

      const hardware = await service.apply({
        all: false,
        deviceId: 0,
        look: { effect: 'static', color: { r: 255, g: 0, b: 0 }, brightness: 100, speed: 0 },
      })
      expect(hardware.ok).toBe(true)
      await waitForPacket(mock.packets, (packet) => packet.id === 1101 && packet.devId === 0)

      const software = await service.apply({
        all: false,
        deviceId: 1,
        look: { effect: 'wave', color: { r: 0, g: 0, b: 255 }, brightness: 80, speed: 80 },
      })
      expect(software.ok).toBe(true)
      await waitForPacket(mock.packets, (packet) => packet.id === 1100 && packet.devId === 1)
      await waitForPacket(mock.packets, (packet) => packet.id === 1050 && packet.devId === 1)
      expect(mock.packets.some((packet) => packet.id === 1050 && packet.devId === 0)).toBe(false)
    } finally {
      service.stop()
      await mock.close()
    }
  })
})

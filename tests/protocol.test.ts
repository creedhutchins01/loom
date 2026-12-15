import { describe, expect, it } from 'vitest'
import { ColorMode, ModeFlag } from '../shared/types'
import {
  encodeController,
  encodePacket,
  encodeUpdateLeds,
  encodeUpdateMode,
  encodeUpdateSingleLed,
  encodeUpdateZoneLeds,
  parseController,
  takePacket,
} from '../electron/openrgb/protocol'
import { controller, mode } from './support/devices'

function u16(value: number): Buffer {
  const buffer = Buffer.alloc(2)
  buffer.writeUInt16LE(value, 0)
  return buffer
}

function u32(value: number): Buffer {
  const buffer = Buffer.alloc(4)
  buffer.writeUInt32LE(value, 0)
  return buffer
}

function i32(value: number): Buffer {
  const buffer = Buffer.alloc(4)
  buffer.writeInt32LE(value, 0)
  return buffer
}

function str(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8')
  return Buffer.concat([u16(bytes.length + 1), bytes, Buffer.from([0])])
}

describe('OpenRGB packets', () => {
  it('parses a hand-built protocol 3 controller and matches the encoder', () => {
    const body = Buffer.concat([
      i32(5),
      str('K70'),
      str('Corsair'),
      str('KB'),
      str('1'),
      str('S'),
      str('L'),
      u16(1),
      i32(0),
      str('Static'),
      i32(1),
      u32(ModeFlag.HasSpeed | ModeFlag.HasBrightness | ModeFlag.HasModeSpecificColor),
      u32(1),
      u32(10),
      u32(0),
      u32(100),
      u32(1),
      u32(1),
      u32(5),
      u32(100),
      u32(0),
      u32(ColorMode.ModeSpecific),
      u16(1),
      Buffer.from([255, 0, 0, 0]),
      u16(0),
      u16(0),
      u16(0),
    ])
    const payload = Buffer.concat([u32(body.length + 4), body])
    const parsed = parseController(payload, 3)
    expect(parsed.name).toBe('K70')
    expect(parsed.vendor).toBe('Corsair')
    expect(parsed.type).toBe(5)
    expect(parsed.modes[0]?.name).toBe('Static')
    expect(parsed.modes[0]?.colors).toEqual([{ r: 255, g: 0, b: 0 }])
    expect(parsed.modes[0]?.speedMax).toBe(10)
    expect(parsed.modes[0]?.brightness).toBe(100)

    const encoded = encodeController(3, {
      ...parsed,
      modes: parsed.modes.map((item, index) => ({ ...item, index })),
    })
    expect(encoded.equals(payload)).toBe(true)
  })

  it('round-trips protocol 5 zones, segments, and alternate names', () => {
    const original = controller({
      type: 5,
      name: 'K100',
      vendor: 'Corsair',
      description: 'Keyboard',
      version: '1.2',
      serial: 'ABC',
      location: 'HID',
      activeMode: 1,
      flags: 3,
      ledDisplayNames: ['Logo'],
      modes: [
        mode('Direct', ModeFlag.HasPerLedColor, { index: 0, colorMode: ColorMode.PerLed }),
        mode('Off', 0, { index: 1 }),
      ],
      zones: [
        {
          name: 'Keys',
          type: 2,
          ledsMin: 4,
          ledsMax: 4,
          ledsCount: 4,
          matrix: { height: 2, width: 2, map: [0, 1, 0xffffffff, 2] },
          segments: [{ name: 'Main', type: 1, start: 0, count: 4 }],
          flags: 9,
        },
      ],
      leds: [
        { name: 'A', value: 1 },
        { name: 'B', value: 2 },
      ],
      colors: [
        { r: 1, g: 2, b: 3 },
        { r: 4, g: 5, b: 6 },
      ],
    })
    const parsed = parseController(encodeController(5, original), 5)
    expect(parsed).toEqual(original)
    const legacy = parseController(encodeController(0, original), 0)
    expect(legacy.vendor).toBe('')
    expect(legacy.name).toBe('K100')
    expect(legacy.zones[0]?.segments).toEqual([])
  })

  it('sizes update packets to the header length', () => {
    const packet = encodePacket(2, 1101, encodeUpdateMode(4, mode('Static', 0, { index: 2 })))
    const taken = takePacket(packet)
    expect(taken?.packet.devId).toBe(2)
    expect(taken?.packet.id).toBe(1101)
    const payload = taken?.packet.payload ?? Buffer.alloc(0)
    expect(payload.readUInt32LE(0)).toBe(payload.length)
    expect(payload.readInt32LE(4)).toBe(2)

    const leds = encodeUpdateLeds([{ r: 1, g: 2, b: 3 }])
    expect(leds.readUInt32LE(0)).toBe(leds.length)
    expect(leds.readUInt16LE(4)).toBe(1)
    expect([...leds.subarray(6, 10)]).toEqual([1, 2, 3, 0])

    const zone = encodeUpdateZoneLeds(2, [{ r: 9, g: 8, b: 7 }])
    expect(zone.readUInt32LE(0)).toBe(zone.length)
    expect(zone.readUInt32LE(4)).toBe(2)
    expect(zone.readUInt16LE(8)).toBe(1)

    const single = encodeUpdateSingleLed(4, { r: 1, g: 2, b: 3 })
    expect(single.length).toBe(8)
    expect(single.readInt32LE(0)).toBe(4)
    expect([...single.subarray(4, 8)]).toEqual([1, 2, 3, 0])
  })
})

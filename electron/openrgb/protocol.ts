import type { ModeInfo, RGB } from '../../shared/types'

export const CLIENT_PROTOCOL_VERSION = 5
export const MAX_PACKET_BYTES = 8 * 1024 * 1024

export const PacketId = {
  RequestControllerCount: 0,
  RequestControllerData: 1,
  RequestProtocolVersion: 40,
  SetClientName: 50,
  DeviceListUpdated: 100,
  UpdateLeds: 1050,
  UpdateZoneLeds: 1051,
  UpdateSingleLed: 1052,
  SetCustomMode: 1100,
  UpdateMode: 1101,
} as const

export class ProtocolError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProtocolError'
  }
}

export interface MatrixMap {
  height: number
  width: number
  map: number[]
}

export interface SegmentInfo {
  name: string
  type: number
  start: number
  count: number
}

export interface ZoneInfo {
  name: string
  type: number
  ledsMin: number
  ledsMax: number
  ledsCount: number
  matrix: MatrixMap | null
  segments: SegmentInfo[]
  flags: number
}

export interface LedInfo {
  name: string
  value: number
}

export interface Controller {
  type: number
  name: string
  vendor: string
  description: string
  version: string
  serial: string
  location: string
  activeMode: number
  modes: ModeInfo[]
  zones: ZoneInfo[]
  leds: LedInfo[]
  colors: RGB[]
  ledDisplayNames: string[]
  flags: number
}

export interface RawPacket {
  devId: number
  id: number
  payload: Buffer
}

export class Reader {
  private offset = 0

  constructor(private readonly buf: Buffer) {}

  remaining(): number {
    return this.buf.length - this.offset
  }

  private need(size: number): void {
    if (this.offset + size > this.buf.length) {
      throw new ProtocolError('truncated OpenRGB packet')
    }
  }

  u8(): number {
    this.need(1)
    const value = this.buf.readUInt8(this.offset)
    this.offset += 1
    return value
  }

  u16(): number {
    this.need(2)
    const value = this.buf.readUInt16LE(this.offset)
    this.offset += 2
    return value
  }

  u32(): number {
    this.need(4)
    const value = this.buf.readUInt32LE(this.offset)
    this.offset += 4
    return value
  }

  i32(): number {
    this.need(4)
    const value = this.buf.readInt32LE(this.offset)
    this.offset += 4
    return value
  }

  bytes(size: number): Buffer {
    this.need(size)
    const value = this.buf.subarray(this.offset, this.offset + size)
    this.offset += size
    return value
  }

  string(): string {
    const length = this.u16()
    if (length > this.remaining()) throw new ProtocolError('truncated OpenRGB string')
    return this.bytes(length).toString('utf8').replace(/\0+$/g, '')
  }
}

export function u32(value: number): Buffer {
  const buffer = Buffer.alloc(4)
  buffer.writeUInt32LE(value >>> 0, 0)
  return buffer
}

export function i32(value: number): Buffer {
  const buffer = Buffer.alloc(4)
  buffer.writeInt32LE(value | 0, 0)
  return buffer
}

export function u16(value: number): Buffer {
  const buffer = Buffer.alloc(2)
  buffer.writeUInt16LE(value & 0xffff, 0)
  return buffer
}

export function encodeString(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8')
  return Buffer.concat([u16(bytes.length + 1), bytes, Buffer.from([0])])
}

export function encodeColor(color: RGB): Buffer {
  return Buffer.from([color.r & 0xff, color.g & 0xff, color.b & 0xff, 0])
}

export function encodePacket(devId: number, id: number, payload: Buffer): Buffer {
  const header = Buffer.alloc(16)
  header.write('ORGB', 0, 'ascii')
  header.writeUInt32LE(devId >>> 0, 4)
  header.writeUInt32LE(id >>> 0, 8)
  header.writeUInt32LE(payload.length, 12)
  return Buffer.concat([header, payload])
}

export function takePacket(buffer: Buffer): { packet: RawPacket; rest: Buffer } | null {
  if (buffer.length < 16) return null
  if (buffer.toString('ascii', 0, 4) !== 'ORGB') {
    throw new ProtocolError('OpenRGB stream was not the SDK protocol')
  }
  const size = buffer.readUInt32LE(12)
  if (size > MAX_PACKET_BYTES) throw new ProtocolError('OpenRGB packet is too large')
  if (buffer.length < 16 + size) return null
  return {
    packet: {
      devId: buffer.readUInt32LE(4),
      id: buffer.readUInt32LE(8),
      payload: Buffer.from(buffer.subarray(16, 16 + size)),
    },
    rest: buffer.subarray(16 + size),
  }
}

function readCount(reader: Reader, label: string): number {
  const count = reader.u16()
  if (count > 8192) throw new ProtocolError(`${label} count is unreasonable`)
  return count
}

function readColors(reader: Reader): RGB[] {
  const count = readCount(reader, 'color')
  const colors: RGB[] = []
  for (let index = 0; index < count; index += 1) {
    const r = reader.u8()
    const g = reader.u8()
    const b = reader.u8()
    reader.u8()
    colors.push({ r, g, b })
  }
  return colors
}

export function parseMode(reader: Reader, protocol: number, index: number): ModeInfo {
  const name = reader.string()
  const value = protocol < 6 ? reader.i32() : 0
  const flags = reader.u32()
  const speedMin = reader.u32()
  const speedMax = reader.u32()
  const brightnessMin = protocol >= 3 ? reader.u32() : 0
  const brightnessMax = protocol >= 3 ? reader.u32() : 0
  const colorsMin = reader.u32()
  const colorsMax = reader.u32()
  const speed = reader.u32()
  const brightness = protocol >= 3 ? reader.u32() : 0
  const direction = reader.u32()
  const colorMode = reader.u32()
  const colors = readColors(reader)
  return {
    index,
    name,
    value,
    flags,
    speedMin,
    speedMax,
    brightnessMin,
    brightnessMax,
    colorsMin,
    colorsMax,
    speed,
    brightness,
    direction,
    colorMode,
    colors,
  }
}

function parseZone(reader: Reader, protocol: number): ZoneInfo {
  const name = reader.string()
  const type = reader.i32()
  const ledsMin = reader.u32()
  const ledsMax = reader.u32()
  const ledsCount = reader.u32()
  const matrixBytes = reader.u16()
  let matrix: MatrixMap | null = null
  if (matrixBytes > 0) {
    if (matrixBytes < 8 || (matrixBytes - 8) % 4 !== 0) {
      throw new ProtocolError('OpenRGB zone matrix is invalid')
    }
    const height = reader.u32()
    const width = reader.u32()
    const cells = (matrixBytes - 8) / 4
    const map: number[] = []
    for (let index = 0; index < cells; index += 1) map.push(reader.u32())
    matrix = { height, width, map }
  }
  const segments: SegmentInfo[] = []
  if (protocol >= 4) {
    const count = readCount(reader, 'segment')
    for (let index = 0; index < count; index += 1) {
      segments.push({
        name: reader.string(),
        type: reader.i32(),
        start: reader.u32(),
        count: reader.u32(),
      })
    }
  }
  const flags = protocol >= 5 ? reader.u32() : 0
  return { name, type, ledsMin, ledsMax, ledsCount, matrix, segments, flags }
}

function parseLed(reader: Reader, protocol: number): LedInfo {
  return {
    name: reader.string(),
    value: protocol < 6 ? reader.u32() : 0,
  }
}

export function parseController(payload: Buffer, protocol: number): Controller {
  if (payload.length < 4) throw new ProtocolError('controller data is empty')
  const declared = payload.readUInt32LE(0)
  if (declared > payload.length) throw new ProtocolError('controller data is truncated')
  const reader = new Reader(payload.subarray(0, declared))
  reader.u32()
  const type = reader.i32()
  const name = reader.string()
  const vendor = protocol >= 1 ? reader.string() : ''
  const description = reader.string()
  const version = reader.string()
  const serial = reader.string()
  const location = reader.string()
  const numModes = readCount(reader, 'mode')
  const activeMode = reader.i32()
  const modes: ModeInfo[] = []
  for (let index = 0; index < numModes; index += 1) {
    modes.push(parseMode(reader, protocol, index))
  }
  const zoneCount = readCount(reader, 'zone')
  const zones: ZoneInfo[] = []
  for (let index = 0; index < zoneCount; index += 1) zones.push(parseZone(reader, protocol))
  const ledCount = readCount(reader, 'led')
  const leds: LedInfo[] = []
  for (let index = 0; index < ledCount; index += 1) leds.push(parseLed(reader, protocol))
  const colors = readColors(reader)
  const ledDisplayNames: string[] = []
  let flags = 0
  if (protocol >= 5) {
    const nameCount = readCount(reader, 'led name')
    for (let index = 0; index < nameCount; index += 1) ledDisplayNames.push(reader.string())
    flags = reader.u32()
  }
  if (reader.remaining() !== 0) {
    throw new ProtocolError(`controller data has ${reader.remaining()} unused bytes`)
  }
  return {
    type,
    name,
    vendor,
    description,
    version,
    serial,
    location,
    activeMode,
    modes,
    zones,
    leds,
    colors,
    ledDisplayNames,
    flags,
  }
}

export function encodeMode(protocol: number, mode: ModeInfo): Buffer {
  const parts: Buffer[] = [encodeString(mode.name)]
  if (protocol < 6) parts.push(i32(mode.value))
  parts.push(
    u32(mode.flags),
    u32(mode.speedMin),
    u32(mode.speedMax),
  )
  if (protocol >= 3) parts.push(u32(mode.brightnessMin), u32(mode.brightnessMax))
  parts.push(u32(mode.colorsMin), u32(mode.colorsMax), u32(mode.speed))
  if (protocol >= 3) parts.push(u32(mode.brightness))
  parts.push(u32(mode.direction), u32(mode.colorMode), u16(mode.colors.length))
  for (const color of mode.colors) parts.push(encodeColor(color))
  return Buffer.concat(parts)
}

function encodeZone(protocol: number, zone: ZoneInfo): Buffer {
  const parts: Buffer[] = [
    encodeString(zone.name),
    i32(zone.type),
    u32(zone.ledsMin),
    u32(zone.ledsMax),
    u32(zone.ledsCount),
  ]
  if (zone.matrix && zone.matrix.height > 0 && zone.matrix.width > 0) {
    const byteSize = 8 + zone.matrix.map.length * 4
    if (byteSize > 0xffff) throw new ProtocolError('zone matrix is too large')
    parts.push(u16(byteSize), u32(zone.matrix.height), u32(zone.matrix.width))
    for (const cell of zone.matrix.map) parts.push(u32(cell))
  } else {
    parts.push(u16(0))
  }
  if (protocol >= 4) {
    parts.push(u16(zone.segments.length))
    for (const segment of zone.segments) {
      parts.push(encodeString(segment.name), i32(segment.type), u32(segment.start), u32(segment.count))
    }
  }
  if (protocol >= 5) parts.push(u32(zone.flags))
  return Buffer.concat(parts)
}

export function encodeController(protocol: number, controller: Controller): Buffer {
  const parts: Buffer[] = [i32(controller.type), encodeString(controller.name)]
  if (protocol >= 1) parts.push(encodeString(controller.vendor))
  parts.push(
    encodeString(controller.description),
    encodeString(controller.version),
    encodeString(controller.serial),
    encodeString(controller.location),
    u16(controller.modes.length),
    i32(controller.activeMode),
  )
  for (const mode of controller.modes) parts.push(encodeMode(protocol, mode))
  parts.push(u16(controller.zones.length))
  for (const zone of controller.zones) parts.push(encodeZone(protocol, zone))
  parts.push(u16(controller.leds.length))
  for (const led of controller.leds) {
    parts.push(encodeString(led.name))
    if (protocol < 6) parts.push(u32(led.value))
  }
  parts.push(u16(controller.colors.length))
  for (const color of controller.colors) parts.push(encodeColor(color))
  if (protocol >= 5) {
    parts.push(u16(controller.ledDisplayNames.length))
    for (const name of controller.ledDisplayNames) parts.push(encodeString(name))
    parts.push(u32(controller.flags))
  }
  const body = Buffer.concat(parts)
  return Buffer.concat([u32(body.length + 4), body])
}

export function encodeUpdateMode(protocol: number, mode: ModeInfo): Buffer {
  const description = Buffer.concat([i32(mode.index), encodeMode(protocol, mode)])
  return Buffer.concat([u32(description.length + 4), description])
}

export function encodeUpdateLeds(colors: RGB[]): Buffer {
  const body = [u16(colors.length)]
  for (const color of colors) body.push(encodeColor(color))
  const description = Buffer.concat(body)
  return Buffer.concat([u32(description.length + 4), description])
}

export function encodeUpdateZoneLeds(zoneIndex: number, colors: RGB[]): Buffer {
  const body = [u32(zoneIndex), u16(colors.length)]
  for (const color of colors) body.push(encodeColor(color))
  const description = Buffer.concat(body)
  return Buffer.concat([u32(description.length + 4), description])
}

export function encodeUpdateSingleLed(ledIndex: number, color: RGB): Buffer {
  return Buffer.concat([i32(ledIndex), encodeColor(color)])
}

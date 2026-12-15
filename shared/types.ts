export type EffectId = 'static' | 'breathing' | 'rainbow' | 'wave' | 'off'

export type BrandId = 'corsair' | 'asus' | 'msi' | 'nzxt' | 'other'

export interface RGB {
  r: number
  g: number
  b: number
}

export interface Look {
  effect: EffectId
  color: RGB
  brightness: number
  speed: number
}

export const DEVICE_TYPE_IDS = [
  'motherboard',
  'dram',
  'gpu',
  'cooler',
  'ledstrip',
  'keyboard',
  'mouse',
  'mousemat',
  'headset',
  'headsetStand',
  'gamepad',
  'light',
  'speaker',
  'virtual',
  'storage',
  'case',
  'microphone',
  'accessory',
  'keypad',
  'unknown',
] as const

export type DeviceTypeId = (typeof DEVICE_TYPE_IDS)[number]

/** Zones at or below this size offer one button per LED. */
export const LED_PICK_LIMIT = 8

export interface LedView {
  index: number
  name: string
}

export interface ZoneView {
  index: number
  name: string
  ledCount: number
  leds: LedView[]
}

export interface DeviceView {
  id: number
  name: string
  vendor: string
  type: DeviceTypeId
  typeLabel: string
  brand: BrandId
  ledCount: number
  zones: ZoneView[]
}

export type PartTarget =
  | { scope: 'device' }
  | { scope: 'zone'; zoneIndex: number }
  | { scope: 'led'; zoneIndex: number; ledIndex: number }

export interface AppState {
  connected: boolean
  devices: DeviceView[]
}

export interface ApplyRequest {
  all: boolean
  deviceId: number | null
  look: Look
  /** Ignored when `all` is true. Omitted means the whole device. */
  part?: PartTarget
}

export interface ApplyResult {
  ok: boolean
  message: string
}

export interface LoomApi {
  getState(): Promise<AppState>
  refresh(): Promise<AppState>
  apply(request: ApplyRequest): Promise<ApplyResult>
  onState(listener: (state: AppState) => void): () => void
}

export interface ModeInfo {
  index: number
  name: string
  value: number
  flags: number
  speedMin: number
  speedMax: number
  brightnessMin: number
  brightnessMax: number
  colorsMin: number
  colorsMax: number
  speed: number
  brightness: number
  direction: number
  colorMode: number
  colors: RGB[]
}

export const ModeFlag = {
  HasSpeed: 1 << 0,
  HasDirectionLr: 1 << 1,
  HasDirectionUd: 1 << 2,
  HasDirectionHv: 1 << 3,
  HasBrightness: 1 << 4,
  HasPerLedColor: 1 << 5,
  HasModeSpecificColor: 1 << 6,
  HasRandomColor: 1 << 7,
} as const

export const ColorMode = {
  None: 0,
  PerLed: 1,
  ModeSpecific: 2,
  Random: 3,
} as const

export const DEFAULT_LOOK: Look = {
  effect: 'static',
  color: { r: 255, g: 26, b: 45 },
  brightness: 100,
  speed: 50,
}

const DEVICE_LABELS: Record<DeviceTypeId, string> = {
  motherboard: 'Motherboard',
  dram: 'Memory',
  gpu: 'Graphics card',
  cooler: 'Cooler',
  ledstrip: 'Light strip',
  keyboard: 'Keyboard',
  mouse: 'Mouse',
  mousemat: 'Mousepad',
  headset: 'Headset',
  headsetStand: 'Headset stand',
  gamepad: 'Gamepad',
  light: 'Light',
  speaker: 'Speaker',
  virtual: 'Virtual device',
  storage: 'Storage',
  case: 'Case',
  microphone: 'Microphone',
  accessory: 'Accessory',
  keypad: 'Keypad',
  unknown: 'Device',
}

export function deviceTypeFromCode(code: number): DeviceTypeId {
  return DEVICE_TYPE_IDS[code] ?? 'unknown'
}

export function deviceTypeLabel(type: DeviceTypeId): string {
  return DEVICE_LABELS[type]
}

export function effectLabel(effect: EffectId): string {
  switch (effect) {
    case 'static':
      return 'Static'
    case 'breathing':
      return 'Breathing'
    case 'rainbow':
      return 'Rainbow'
    case 'wave':
      return 'Wave'
    case 'off':
      return 'Off'
    default: {
      const never: never = effect
      return never
    }
  }
}

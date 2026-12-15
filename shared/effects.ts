import { clampPercent, hsvToRgb, scaleColor } from './color'
import { ColorMode, ModeFlag, type EffectId, type Look, type ModeInfo, type RGB } from './types'

export interface HardwarePlan {
  kind: 'hardware'
  mode: ModeInfo
}

export interface SoftwarePlan {
  kind: 'software'
  animate: boolean
}

export type EffectPlan = HardwarePlan | SoftwarePlan

export function mapRange(from: number, to: number, percent: number): number {
  const t = clampPercent(percent) / 100
  return Math.round(from + (to - from) * t)
}

export function cycleDurationMs(speed: number): number {
  return 2400 - (clampPercent(speed) / 100) * 2000
}

export function breathAmount(phase: number): number {
  const wrapped = ((phase % 1) + 1) % 1
  const wave = 0.5 - 0.5 * Math.cos(wrapped * Math.PI * 2)
  return 0.2 + 0.8 * wave
}

function modeAcceptsColor(mode: ModeInfo): boolean {
  return (mode.flags & ModeFlag.HasModeSpecificColor) !== 0 && mode.colorsMax > 0
}

export function prepareMode(mode: ModeInfo, look: Look): ModeInfo {
  const next: ModeInfo = {
    ...mode,
    colors: mode.colors.map((color) => ({ ...color })),
  }

  if ((mode.flags & ModeFlag.HasSpeed) !== 0) {
    next.speed = mapRange(mode.speedMin, mode.speedMax, look.speed)
  }
  if ((mode.flags & ModeFlag.HasBrightness) !== 0) {
    next.brightness = mapRange(mode.brightnessMin, mode.brightnessMax, look.brightness)
  }

  const acceptsColor = modeAcceptsColor(mode)
  const randomOnly = (mode.flags & ModeFlag.HasRandomColor) !== 0 && !acceptsColor
  if (look.effect === 'rainbow' && randomOnly) {
    next.colorMode = ColorMode.Random
    return next
  }

  if (!acceptsColor) {
    if ((mode.flags & ModeFlag.HasPerLedColor) !== 0) next.colorMode = ColorMode.PerLed
    else if ((mode.flags & ModeFlag.HasRandomColor) !== 0) next.colorMode = ColorMode.Random
    else next.colorMode = ColorMode.None
    return next
  }

  const keepFullColor = (mode.flags & ModeFlag.HasBrightness) !== 0
  const color = keepFullColor ? { ...look.color } : scaleColor(look.color, look.brightness)
  let count = look.effect === 'rainbow' ? mode.colorsMax : Math.max(mode.colorsMin, 1)
  if (count < mode.colorsMin) count = mode.colorsMin
  if (count > mode.colorsMax) count = mode.colorsMax
  if (count < 1) count = 1

  const colors: RGB[] = []
  for (let index = 0; index < count; index += 1) {
    if (look.effect === 'off') {
      colors.push({ r: 0, g: 0, b: 0 })
    } else if (look.effect === 'rainbow' && count > 1) {
      const value = keepFullColor ? 1 : clampPercent(look.brightness) / 100
      colors.push(hsvToRgb(index / count, 1, value))
    } else {
      colors.push({ ...color })
    }
  }
  next.colors = colors
  next.colorMode = ColorMode.ModeSpecific
  return next
}

function namedMode(modes: ModeInfo[], effect: EffectId): ModeInfo | undefined {
  const matches = (test: (name: string) => boolean) =>
    modes.find((mode) => test(mode.name.trim().toLowerCase()))

  switch (effect) {
    case 'off':
      return matches((name) => name === 'off' || name === 'disabled')
    case 'static':
      return matches((name) => name === 'static' || name === 'fixed' || name === 'solid' || name === 'still')
    case 'breathing':
      return matches((name) => name.includes('breath'))
    case 'rainbow':
      return matches(
        (name) =>
          (name.includes('rainbow') || name.includes('spectrum') || name.includes('cycle')) &&
          !name.includes('wave'),
      )
    case 'wave':
      return matches((name) => /\bwave\b/.test(name) || name.includes('marquee') || name.includes('ripple'))
    default: {
      const never: never = effect
      return never
    }
  }
}

export function planEffect(input: { modes: ModeInfo[]; ledCount: number; look: Look }): EffectPlan {
  const named = namedMode(input.modes, input.look.effect)
  if (named && !/^(direct|custom)$/i.test(named.name.trim())) {
    return { kind: 'hardware', mode: prepareMode(named, input.look) }
  }
  const animate =
    input.look.effect === 'breathing' || input.look.effect === 'rainbow' || input.look.effect === 'wave'
  return { kind: 'software', animate }
}

export function frameColors(
  effect: EffectId,
  color: RGB,
  brightness: number,
  ledCount: number,
  phase: number,
): RGB[] {
  const count = Number.isFinite(ledCount) ? Math.max(0, Math.floor(ledCount)) : 0
  const colors: RGB[] = []
  if (count === 0) return colors

  if (effect === 'off') {
    for (let index = 0; index < count; index += 1) colors.push({ r: 0, g: 0, b: 0 })
    return colors
  }

  const scaled = scaleColor(color, brightness)
  if (effect === 'static') {
    for (let index = 0; index < count; index += 1) colors.push({ ...scaled })
    return colors
  }

  if (effect === 'breathing') {
    const dimmed = scaleColor(color, clampPercent(brightness) * breathAmount(phase))
    for (let index = 0; index < count; index += 1) colors.push({ ...dimmed })
    return colors
  }

  if (effect === 'rainbow') {
    const value = clampPercent(brightness) / 100
    for (let index = 0; index < count; index += 1) {
      colors.push(hsvToRgb((phase + index / count) % 1, 1, value))
    }
    return colors
  }

  if (effect === 'wave') {
    const position = (((phase % 1) + 1) % 1) * count
    const sigma = Math.max(1, count / 6)
    for (let index = 0; index < count; index += 1) {
      const raw = Math.abs(index - position)
      const distance = Math.min(raw, count - raw)
      const intensity = Math.exp(-(distance * distance) / (2 * sigma * sigma))
      colors.push(scaleColor(scaled, intensity * 100))
    }
    return colors
  }

  const never: never = effect
  return never
}

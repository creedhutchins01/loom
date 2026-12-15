import type { RGB } from './types'

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, value))
}

export function clampByte(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(255, Math.round(value)))
}

export function scaleColor(color: RGB, percent: number): RGB {
  const scale = clampPercent(percent) / 100
  return {
    r: clampByte(color.r * scale),
    g: clampByte(color.g * scale),
    b: clampByte(color.b * scale),
  }
}

export function rgbCss(color: RGB, alpha?: number): string {
  if (alpha === undefined) return `rgb(${color.r} ${color.g} ${color.b})`
  return `rgb(${color.r} ${color.g} ${color.b} / ${alpha})`
}

export function hsvToRgb(h: number, s: number, v: number): RGB {
  const hue = ((h % 1) + 1) % 1
  const sat = Math.min(1, Math.max(0, s))
  const value = Math.min(1, Math.max(0, v))
  const sector = Math.floor(hue * 6)
  const fraction = hue * 6 - sector
  const p = value * (1 - sat)
  const q = value * (1 - fraction * sat)
  const t = value * (1 - (1 - fraction) * sat)
  let r = 0
  let g = 0
  let b = 0
  switch (sector % 6) {
    case 0:
      r = value
      g = t
      b = p
      break
    case 1:
      r = q
      g = value
      b = p
      break
    case 2:
      r = p
      g = value
      b = t
      break
    case 3:
      r = p
      g = q
      b = value
      break
    case 4:
      r = t
      g = p
      b = value
      break
    default:
      r = value
      g = p
      b = q
      break
  }
  return { r: clampByte(r * 255), g: clampByte(g * 255), b: clampByte(b * 255) }
}

export function rgbToHsv(color: RGB): { h: number; s: number; v: number } {
  const r = color.r / 255
  const g = color.g / 255
  const b = color.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  let h = 0
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6
    else if (max === g) h = (b - r) / delta + 2
    else h = (r - g) / delta + 4
    h /= 6
    if (h < 0) h += 1
  }
  const s = max === 0 ? 0 : delta / max
  return { h, s, v: max }
}

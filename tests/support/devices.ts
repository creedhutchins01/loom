import { ColorMode, ModeFlag, type ModeInfo } from '../../shared/types'
import type { Controller } from '../../electron/openrgb/protocol'

export function mode(name: string, flags = 0, extra: Partial<ModeInfo> = {}): ModeInfo {
  return {
    index: extra.index ?? 0,
    name,
    value: extra.value ?? 0,
    flags,
    speedMin: extra.speedMin ?? 0,
    speedMax: extra.speedMax ?? 0,
    brightnessMin: extra.brightnessMin ?? 0,
    brightnessMax: extra.brightnessMax ?? 0,
    colorsMin: extra.colorsMin ?? 0,
    colorsMax: extra.colorsMax ?? 0,
    speed: extra.speed ?? 0,
    brightness: extra.brightness ?? 0,
    direction: extra.direction ?? 0,
    colorMode: extra.colorMode ?? ColorMode.None,
    colors: extra.colors ?? [],
  }
}

export function controller(partial: Partial<Controller> & Pick<Controller, 'name' | 'vendor' | 'type'>): Controller {
  return {
    description: '',
    version: '',
    serial: '',
    location: '',
    activeMode: 0,
    modes: [],
    zones: [],
    leds: [],
    colors: [],
    ledDisplayNames: [],
    flags: 0,
    ...partial,
  }
}

export const colorFlags = ModeFlag.HasModeSpecificColor | ModeFlag.HasSpeed | ModeFlag.HasBrightness

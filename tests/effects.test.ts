import { describe, expect, it } from 'vitest'
import { frameColors, planEffect, prepareMode } from '../shared/effects'
import { ColorMode, ModeFlag, type Look } from '../shared/types'
import { colorFlags, mode } from './support/devices'

const red: Look = { effect: 'static', color: { r: 200, g: 0, b: 0 }, brightness: 50, speed: 100 }

describe('effect plans', () => {
  it('uses a named static mode and keeps the original mode untouched', () => {
    const staticMode = mode('Static', colorFlags, {
      speedMin: 100,
      speedMax: 0,
      brightnessMin: 0,
      brightnessMax: 100,
      colorsMin: 1,
      colorsMax: 2,
      speed: 40,
      colors: [{ r: 1, g: 2, b: 3 }],
    })
    const plan = planEffect({ modes: [mode('Direct', ModeFlag.HasPerLedColor), staticMode], ledCount: 10, look: red })
    expect(plan.kind).toBe('hardware')
    if (plan.kind !== 'hardware') return
    expect(plan.mode.name).toBe('Static')
    expect(plan.mode.speed).toBe(0)
    expect(plan.mode.brightness).toBe(50)
    expect(plan.mode.colors).toEqual([{ r: 200, g: 0, b: 0 }])
    expect(staticMode.speed).toBe(40)
    expect(staticMode.colors).toEqual([{ r: 1, g: 2, b: 3 }])
  })

  it('paints static on the LEDs when the device only has Direct', () => {
    const plan = planEffect({
      modes: [mode('Direct', ModeFlag.HasPerLedColor)],
      ledCount: 8,
      look: red,
    })
    expect(plan).toEqual({ kind: 'software', animate: false })
  })

  it('separates rainbow wave from spectrum cycle', () => {
    const modes = [mode('Rainbow Wave', ModeFlag.HasRandomColor), mode('Spectrum Cycle', ModeFlag.HasRandomColor)]
    const rainbow = planEffect({ modes, ledCount: 4, look: { ...red, effect: 'rainbow' } })
    const wave = planEffect({ modes, ledCount: 4, look: { ...red, effect: 'wave' } })
    expect(rainbow.kind).toBe('hardware')
    expect(wave.kind).toBe('hardware')
    if (rainbow.kind === 'hardware') expect(rainbow.mode.name).toBe('Spectrum Cycle')
    if (wave.kind === 'hardware') expect(wave.mode.name).toBe('Rainbow Wave')
    if (rainbow.kind === 'hardware') expect(rainbow.mode.colorMode).toBe(ColorMode.Random)
  })

  it('animates in software when the device has no wave mode', () => {
    const plan = planEffect({
      modes: [mode('Static', colorFlags, { colorsMin: 1, colorsMax: 1 })],
      ledCount: 6,
      look: { ...red, effect: 'wave' },
    })
    expect(plan).toEqual({ kind: 'software', animate: true })
  })

  it('scales color when the mode has no brightness field', () => {
    const prepared = prepareMode(
      mode('Breathing', ModeFlag.HasModeSpecificColor, { colorsMin: 2, colorsMax: 2, colors: [] }),
      { ...red, effect: 'breathing' },
    )
    expect(prepared.colors).toEqual([
      { r: 100, g: 0, b: 0 },
      { r: 100, g: 0, b: 0 },
    ])
  })
})

describe('frames', () => {
  it('builds static, off, breathing, rainbow, and wave frames', () => {
    const color = { r: 255, g: 0, b: 0 }
    expect(frameColors('off', color, 100, 4, 0)).toEqual([
      { r: 0, g: 0, b: 0 },
      { r: 0, g: 0, b: 0 },
      { r: 0, g: 0, b: 0 },
      { r: 0, g: 0, b: 0 },
    ])
    expect(frameColors('static', color, 50, 2, 0.4)).toEqual([
      { r: 128, g: 0, b: 0 },
      { r: 128, g: 0, b: 0 },
    ])
    const dim = frameColors('breathing', color, 100, 1, 0)[0]?.r ?? 0
    const bright = frameColors('breathing', color, 100, 1, 0.5)[0]?.r ?? 0
    expect(bright).toBeGreaterThan(dim)
    const rainbow = frameColors('rainbow', color, 100, 3, 0)
    expect(rainbow[0]).not.toEqual(rainbow[1])
    const wave = frameColors('wave', color, 100, 12, 0)
    expect(wave[0]?.r ?? 0).toBeGreaterThan(wave[6]?.r ?? 0)
    expect(frameColors('static', color, 100, 0, 0)).toEqual([])
  })
})

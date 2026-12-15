import { ModeFlag } from '../shared/types'
import { colorFlags, controller, mode } from '../tests/support/devices'
import { startMock } from '../tests/support/mock-openrgb'

const lit = {
  speedMin: 1,
  speedMax: 100,
  brightnessMin: 0,
  brightnessMax: 100,
  colorsMin: 1,
  colorsMax: 1,
  colors: [{ r: 255, g: 255, b: 255 }],
}

const modes = [
  mode('Direct', ModeFlag.HasPerLedColor, { index: 0 }),
  mode('Static', colorFlags, { index: 1, ...lit }),
  mode('Breathing', colorFlags, { index: 2, ...lit }),
  mode('Spectrum Cycle', ModeFlag.HasSpeed | ModeFlag.HasRandomColor, { index: 3, speedMin: 1, speedMax: 100 }),
  mode('Rainbow Wave', ModeFlag.HasSpeed | ModeFlag.HasRandomColor, { index: 4, speedMin: 1, speedMax: 100 }),
  mode('Off', 0, { index: 5 }),
]

function device(name: string, vendor: string, type: number, zones: { name: string; leds: string[] }[]) {
  const leds = zones.flatMap((zone) => zone.leds.map((ledName, index) => ({ name: ledName, value: index })))
  return controller({
    type,
    name,
    vendor,
    description: name,
    leds,
    colors: leds.map(() => ({ r: 0, g: 0, b: 0 })),
    zones: zones.map((zone) => ({
      name: zone.name,
      type: zone.leds.length > 1 ? 1 : 0,
      ledsMin: zone.leds.length,
      ledsMax: zone.leds.length,
      ledsCount: zone.leds.length,
      matrix: null,
      segments: [],
      flags: 0,
    })),
    modes,
  })
}

const server = await startMock({
  port: 6742,
  devices: [
    device('K100 RGB', 'Corsair', 5, [
      { name: 'Keys', leds: Array.from({ length: 12 }, (_, index) => `Key ${index + 1}`) },
      { name: 'Logo', leds: ['Logo'] },
      { name: 'Underglow', leds: ['Front', 'Left', 'Right', 'Rear'] },
    ]),
    device('ROG STRIX Z790-E', 'ASUS', 0, [
      { name: 'Chipset', leds: ['Chipset'] },
      { name: 'RGB header', leds: ['Header 1', 'Header 2'] },
    ]),
    device('GeForce RTX 4070', 'MSI', 2, [{ name: 'Logo', leds: ['Logo'] }, { name: 'Fans', leds: ['Fan'] }]),
    device('Kraken Elite', 'NZXT', 3, [
      { name: 'Ring', leds: Array.from({ length: 12 }, (_, index) => `Ring ${index + 1}`) },
      { name: 'Logo', leds: ['Logo'] },
    ]),
    device('Strimer Plus', 'Lian Li', 4, [{ name: 'Strip', leds: Array.from({ length: 18 }, (_, index) => `LED ${index + 1}`) }]),
  ],
})

console.log(`mock OpenRGB listening on ${server.port}`)

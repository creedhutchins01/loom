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

function device(name: string, vendor: string, type: number, leds: number) {
  return controller({
    type,
    name,
    vendor,
    description: name,
    leds: Array.from({ length: leds }, (_, index) => ({ name: `LED ${index + 1}`, value: index })),
    colors: Array.from({ length: leds }, () => ({ r: 0, g: 0, b: 0 })),
    modes: [
      mode('Direct', ModeFlag.HasPerLedColor, { index: 0 }),
      mode('Static', colorFlags, { index: 1, ...lit }),
      mode('Breathing', colorFlags, { index: 2, ...lit }),
      mode('Spectrum Cycle', ModeFlag.HasSpeed | ModeFlag.HasRandomColor, { index: 3, speedMin: 1, speedMax: 100 }),
      mode('Rainbow Wave', ModeFlag.HasSpeed | ModeFlag.HasRandomColor, { index: 4, speedMin: 1, speedMax: 100 }),
      mode('Off', 0, { index: 5 }),
    ],
  })
}

const server = await startMock({
  port: 6742,
  devices: [
    device('K100 RGB', 'Corsair', 5, 18),
    device('ROG STRIX Z790-E', 'ASUS', 0, 8),
    device('GeForce RTX 4070', 'MSI', 2, 12),
    device('Kraken Elite', 'NZXT', 3, 16),
    device('Strimer Plus', 'Lian Li', 4, 18),
  ],
})

console.log(`mock OpenRGB listening on ${server.port}`)

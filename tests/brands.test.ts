import { describe, expect, it } from 'vitest'
import { brandFor, groupDevices } from '../shared/brands'
import { deviceTypeFromCode, deviceTypeLabel, type DeviceView } from '../shared/types'

function device(partial: Pick<DeviceView, 'id' | 'name' | 'vendor' | 'brand'>): DeviceView {
  return {
    type: 'keyboard',
    typeLabel: 'Keyboard',
    ledCount: 1,
    zones: [],
    ...partial,
  }
}

describe('brand grouping', () => {
  it('matches the four vendor names and leaves the rest under Other', () => {
    expect(brandFor('Corsair', 'K100 RGB')).toBe('corsair')
    expect(brandFor('', 'ASUS ROG STRIX Z790-E')).toBe('asus')
    expect(brandFor('ASUS', 'Aura Motherboard')).toBe('asus')
    expect(brandFor('', 'ROG Ryujin')).toBe('asus')
    expect(brandFor('MSI', 'MEG Z690')).toBe('msi')
    expect(brandFor('', 'Mystic Light Strip')).toBe('msi')
    expect(brandFor('NZXT', 'Kraken Elite')).toBe('nzxt')
    expect(brandFor('Razer', 'BlackWidow')).toBe('other')
    expect(brandFor('Gigabyte', 'RGB Fusion')).toBe('other')
    expect(brandFor('', 'Frog LED')).toBe('other')
    expect(brandFor('', 'transmission link')).toBe('other')
  })

  it('keeps brand order and hides empty groups', () => {
    const groups = groupDevices([
      device({ id: 3, name: 'Strimer', vendor: 'Lian Li', brand: 'other' }),
      device({ id: 1, name: 'Kraken', vendor: 'NZXT', brand: 'nzxt' }),
      device({ id: 0, name: 'K100', vendor: 'Corsair', brand: 'corsair' }),
      device({ id: 2, name: 'RTX', vendor: 'MSI', brand: 'msi' }),
    ])
    expect(groups.map((group) => group.brand)).toEqual(['corsair', 'msi', 'nzxt', 'other'])
    expect(groups[0]?.devices.map((item) => item.id)).toEqual([0])
  })

  it('labels OpenRGB device type codes', () => {
    expect(deviceTypeLabel(deviceTypeFromCode(5))).toBe('Keyboard')
    expect(deviceTypeLabel(deviceTypeFromCode(99))).toBe('Device')
  })
})

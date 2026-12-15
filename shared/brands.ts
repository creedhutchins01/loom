import type { BrandId, DeviceView } from './types'

export const BRAND_ORDER: BrandId[] = ['corsair', 'asus', 'msi', 'nzxt', 'other']

export function brandFor(vendor: string, name: string): BrandId {
  const hay = `${vendor} ${name}`.toLowerCase()
  if (hay.includes('corsair')) return 'corsair'
  if (/\b(asus|rog|aura)\b/.test(hay)) return 'asus'
  if (/\bmsi\b/.test(hay) || hay.includes('mystic')) return 'msi'
  if (hay.includes('nzxt')) return 'nzxt'
  return 'other'
}

export function brandLabel(brand: BrandId): string {
  switch (brand) {
    case 'corsair':
      return 'Corsair'
    case 'asus':
      return 'ASUS'
    case 'msi':
      return 'MSI'
    case 'nzxt':
      return 'NZXT'
    case 'other':
      return 'Other'
    default: {
      const never: never = brand
      return never
    }
  }
}

export function groupDevices(devices: DeviceView[]): { brand: BrandId; devices: DeviceView[] }[] {
  return BRAND_ORDER.map((brand) => ({
    brand,
    devices: devices.filter((device) => device.brand === brand),
  })).filter((group) => group.devices.length > 0)
}

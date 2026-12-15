import type { DeviceView, PartTarget } from '../../shared/types'

interface PartPickerProps {
  device: DeviceView
  part: PartTarget
  onSelect: (part: PartTarget) => void
}

export function PartPicker({ device, part, onSelect }: PartPickerProps) {
  const activeZone =
    part.scope === 'zone' || part.scope === 'led'
      ? device.zones.find((zone) => zone.index === part.zoneIndex)
      : undefined

  return (
    <section className="parts" aria-label="Parts">
      <div className="part-row">
        <button
          type="button"
          className={part.scope === 'device' ? 'part on' : 'part'}
          aria-pressed={part.scope === 'device'}
          onClick={() => onSelect({ scope: 'device' })}
        >
          Entire device
        </button>
        {device.zones.map((zone) => {
          const selected = activeZone?.index === zone.index
          return (
            <button
              key={zone.index}
              type="button"
              className={selected ? 'part on' : 'part'}
              aria-pressed={selected && part.scope === 'zone'}
              onClick={() => onSelect({ scope: 'zone', zoneIndex: zone.index })}
            >
              {zone.name}
            </button>
          )
        })}
      </div>
      {activeZone && activeZone.leds.length > 0 ? (
        <div className="part-row" aria-label={`${activeZone.name} LEDs`}>
          {activeZone.leds.map((led) => {
            const selected = part.scope === 'led' && part.ledIndex === led.index
            return (
              <button
                key={led.index}
                type="button"
                className={selected ? 'part on' : 'part'}
                aria-pressed={selected}
                onClick={() => onSelect({ scope: 'led', zoneIndex: activeZone.index, ledIndex: led.index })}
              >
                {led.name}
              </button>
            )
          })}
        </div>
      ) : null}
    </section>
  )
}

export function partLabel(device: DeviceView, part: PartTarget): string {
  switch (part.scope) {
    case 'device':
      return 'Entire device'
    case 'zone':
      return device.zones.find((zone) => zone.index === part.zoneIndex)?.name ?? 'Zone'
    case 'led': {
      for (const zone of device.zones) {
        const led = zone.leds.find((item) => item.index === part.ledIndex)
        if (led) return led.name
      }
      return 'LED'
    }
    default: {
      const never: never = part
      return never
    }
  }
}

export function partLedCount(device: DeviceView, part: PartTarget): number {
  switch (part.scope) {
    case 'device':
      return device.ledCount
    case 'zone':
      return device.zones.find((zone) => zone.index === part.zoneIndex)?.ledCount ?? device.ledCount
    case 'led':
      return 1
    default: {
      const never: never = part
      return never
    }
  }
}

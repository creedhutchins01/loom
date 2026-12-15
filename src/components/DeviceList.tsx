import { brandLabel, groupDevices } from '../../shared/brands'
import type { DeviceView } from '../../shared/types'

interface DeviceListProps {
  devices: DeviceView[]
  selectedId: number | null
  onSelect: (id: number) => void
}

export function DeviceList({ devices, selectedId, onSelect }: DeviceListProps) {
  const groups = groupDevices(devices)
  return (
    <aside className="device-list">
      {groups.map((group) => (
        <section className="group" key={group.brand}>
          <h2>{brandLabel(group.brand)}</h2>
          {group.devices.map((device) => {
            const selected = device.id === selectedId
            const detail =
              group.brand === 'other' && device.vendor
                ? `${device.vendor} · ${device.typeLabel}`
                : device.typeLabel
            return (
              <button
                key={device.id}
                type="button"
                className={selected ? 'device selected' : 'device'}
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(device.id)}
              >
                <span className="device-name">{device.name}</span>
                <span className="device-type">{detail}</span>
              </button>
            )
          })}
        </section>
      ))}
    </aside>
  )
}

import { useEffect, useState } from 'react'
import { rgbCss, scaleColor } from '../../shared/color'
import { breathAmount, frameColors } from '../../shared/effects'
import { brandLabel } from '../../shared/brands'
import type { DeviceView, Look, PartTarget } from '../../shared/types'
import { DeviceGlyph } from './DeviceGlyph'
import { partLabel, partLedCount } from './PartPicker'

interface DeviceStageProps {
  device: DeviceView
  look: Look
  part: PartTarget
}

export function DeviceStage({ device, look, part }: DeviceStageProps) {
  const phase = usePhase(look.effect, look.speed)
  const count = Math.max(partLedCount(device, part), look.effect === 'static' || look.effect === 'off' ? 1 : 12)
  const colors = frameColors(look.effect, look.color, look.brightness, count, phase)
  const sampleCount = Math.min(24, colors.length)
  const samples =
    colors.length <= sampleCount
      ? colors
      : Array.from({ length: sampleCount }, (_, index) => {
          const source = Math.round((index * (colors.length - 1)) / (sampleCount - 1))
          return colors[source] ?? colors[0]
        })
  const lit = look.effect === 'off' ? null : glyphColor(look, phase)
  const glow = lit ? rgbCss(lit, 0.45) : 'transparent'

  return (
    <div className="hero">
      <div className="glow" style={{ background: glow }} />
      <div className="glyph-wrap" style={{ color: lit ? rgbCss(lit) : '#3a3a40' }}>
        <DeviceGlyph type={device.type} />
      </div>
      {device.ledCount > 1 ? (
        <div className="leds" aria-hidden="true">
          {samples.map((color, index) => (
            <span key={index} style={{ background: rgbCss(color) }} />
          ))}
        </div>
      ) : null}
      <p className="eyebrow">{brandLabel(device.brand)}</p>
      <h1>{device.name}</h1>
      <p className="meta">
        {device.typeLabel} · {partLabel(device, part)}
      </p>
    </div>
  )
}

function glyphColor(look: Look, phase: number) {
  if (look.effect === 'breathing') {
    return scaleColor(look.color, look.brightness * breathAmount(phase))
  }
  if (look.effect === 'rainbow') {
    return frameColors('rainbow', look.color, look.brightness, 1, phase)[0] ?? look.color
  }
  return scaleColor(look.color, look.brightness)
}

function usePhase(effect: Look['effect'], speed: number): number {
  const [phase, setPhase] = useState(0)
  useEffect(() => {
    if (effect === 'static' || effect === 'off') {
      setPhase(0)
      return
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (media.matches) return
    let frame = 0
    let last = performance.now()
    let current = 0
    const tick = (now: number) => {
      const cycle = 2400 - (speed / 100) * 2000
      current = (current + (now - last) / cycle) % 1
      last = now
      setPhase(current)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [effect, speed])
  return phase
}

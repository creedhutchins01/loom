import { useEffect, useRef, type PointerEvent } from 'react'
import { hsvToRgb, rgbToHsv } from '../../shared/color'
import type { RGB } from '../../shared/types'

interface ColorWheelProps {
  color: RGB
  onChange: (color: RGB) => void
}

const SIZE = 236

export function ColorWheel({ color, onChange }: ColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hsv = rgbToHsv(color)
  const radius = SIZE / 2 - 8
  const angle = hsv.h * Math.PI * 2
  const distance = hsv.s * radius
  const knobX = SIZE / 2 + Math.cos(angle) * distance
  const knobY = SIZE / 2 + Math.sin(angle) * distance

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const px = Math.round(SIZE * dpr)
    canvas.width = px
    canvas.height = px
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(px, px)
    const wheelRadius = px / 2 - 8 * dpr
    for (let y = 0; y < px; y += 1) {
      for (let x = 0; x < px; x += 1) {
        const dx = x + 0.5 - px / 2
        const dy = y + 0.5 - px / 2
        const dist = Math.hypot(dx, dy)
        const index = (y * px + x) * 4
        if (dist > wheelRadius) continue
        const hue = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1
        const rgb = hsvToRgb(hue, dist / wheelRadius, 1)
        image.data[index] = rgb.r
        image.data[index + 1] = rgb.g
        image.data[index + 2] = rgb.b
        image.data[index + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  }, [])

  function pick(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - rect.left - rect.width / 2
    const dy = event.clientY - rect.top - rect.height / 2
    const limit = rect.width / 2 - 8
    const dist = Math.hypot(dx, dy)
    const scale = dist > limit ? limit / dist : 1
    const hue = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1
    const saturation = Math.min(1, (dist * scale) / limit)
    onChange(hsvToRgb(hue, saturation, 1))
  }

  return (
    <div
      className="wheel"
      style={{ width: SIZE, height: SIZE }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        pick(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event)
      }}
      role="group"
      aria-label="Color"
    >
      <canvas ref={canvasRef} />
      <span className="knob" style={{ left: knobX, top: knobY }} />
    </div>
  )
}

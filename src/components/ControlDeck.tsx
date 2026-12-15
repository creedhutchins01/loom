import type { ReactNode } from 'react'
import { effectLabel, type EffectId, type Look } from '../../shared/types'
import { ColorWheel } from './ColorWheel'

const EFFECTS: EffectId[] = ['static', 'breathing', 'rainbow', 'wave', 'off']

interface ControlDeckProps {
  look: Look
  disabled: boolean
  message: string
  onLook: (look: Look, immediate: boolean) => void
  partSlot?: ReactNode
}

export function ControlDeck({ look, disabled, message, onLook, partSlot }: ControlDeckProps) {
  function patch(partial: Partial<Look>, immediate: boolean) {
    onLook({ ...look, ...partial }, immediate)
  }

  return (
    <section className="deck" aria-label="Lighting">
      {partSlot}
      <ColorWheel color={look.color} onChange={(color) => patch({ color }, false)} />
      <div className="sliders">
        <Slider
          label="Brightness"
          value={look.brightness}
          disabled={disabled}
          onChange={(brightness) => patch({ brightness }, false)}
        />
        <Slider
          label="Speed"
          value={look.speed}
          disabled={disabled}
          onChange={(speed) => patch({ speed }, false)}
        />
      </div>
      <div className="effects" role="listbox" aria-label="Effect">
        {EFFECTS.map((effect) => (
          <button
            key={effect}
            type="button"
            role="option"
            aria-selected={look.effect === effect}
            className={look.effect === effect ? 'tile on' : 'tile'}
            disabled={disabled}
            onClick={() => patch({ effect }, true)}
          >
            <EffectIcon effect={effect} />
            <span>{effectLabel(effect)}</span>
          </button>
        ))}
      </div>
      {message ? <p className="banner">{message}</p> : null}
    </section>
  )
}

function Slider({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string
  value: number
  disabled: boolean
  onChange: (value: number) => void
}) {
  return (
    <label className="slider">
      <span className="slider-top">
        <span>{label}</span>
        <span className="slider-value">{value}</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        disabled={disabled}
        style={{ ['--pct' as string]: `${value}%` }}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function EffectIcon({ effect }: { effect: EffectId }) {
  switch (effect) {
    case 'static':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="7" fill="currentColor" />
        </svg>
      )
    case 'breathing':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="5" fill="currentColor" />
          <circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
    case 'rainbow':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M6 22a10 10 0 0 1 20 0" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M10 22a6 6 0 0 1 12 0" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M14 22a2 2 0 0 1 4 0" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
    case 'wave':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M4 20c3-6 5-6 8 0s5 6 8 0 5-6 8 0" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
    case 'off':
      return (
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 6v8" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M10 10a8 8 0 1 0 12 0" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      )
    default: {
      const never: never = effect
      return never
    }
  }
}

import type { DeviceTypeId } from '../../shared/types'

interface GlyphProps {
  type: DeviceTypeId
}

export function DeviceGlyph({ type }: GlyphProps) {
  return (
    <svg className="glyph" viewBox="0 0 200 130" aria-hidden="true">
      {glyph(type)}
    </svg>
  )
}

function glyph(type: DeviceTypeId) {
  switch (type) {
    case 'motherboard':
      return (
        <g fill="currentColor">
          <rect x="28" y="16" width="144" height="98" />
          <rect x="44" y="30" width="40" height="40" fill="#070708" />
          <rect x="96" y="32" width="60" height="8" fill="#070708" />
          <rect x="96" y="46" width="60" height="8" fill="#070708" />
          <rect x="96" y="60" width="44" height="8" fill="#070708" />
          <rect x="44" y="82" width="112" height="16" fill="#070708" />
        </g>
      )
    case 'dram':
      return (
        <>
          <path fill="currentColor" d="M46 22h28v86H46V22zm8 10h12v8H54v-8zm0 16h12v8H54v-8zm0 16h12v8H54v-8z" />
          <path fill="currentColor" d="M126 22h28v86h-28V22zm8 10h12v8h-12v-8zm0 16h12v8h-12v-8zm0 16h12v8h-12v-8z" />
        </>
      )
    case 'gpu':
      return (
        <g fill="currentColor">
          <rect x="16" y="44" width="148" height="42" />
          <rect x="164" y="54" width="20" height="22" />
          <circle cx="62" cy="65" r="14" fill="#070708" />
          <circle cx="108" cy="65" r="14" fill="#070708" />
        </g>
      )
    case 'cooler':
      return (
        <g fill="currentColor">
          <circle cx="100" cy="65" r="48" />
          <circle cx="100" cy="65" r="16" fill="#070708" />
          <rect x="96" y="22" width="8" height="22" fill="#070708" />
          <rect x="96" y="86" width="8" height="22" fill="#070708" />
          <rect x="54" y="61" width="22" height="8" fill="#070708" />
          <rect x="124" y="61" width="22" height="8" fill="#070708" />
        </g>
      )
    case 'ledstrip':
      return (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M16 48h168v34H16V48zm12 8h16v18H28V56zm24 0h16v18H52V56zm24 0h16v18H76V56zm24 0h16v18h-16V56zm24 0h16v18h-16V56zm24 0h16v18h-16V56z"
        />
      )
    case 'keyboard':
      return (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M18 34h164v68H18V34zm12 10h14v12H30V44zm20 0h14v12H50V44zm20 0h14v12H70V44zm20 0h14v12H90V44zm20 0h14v12h-14V44zm20 0h14v12h-14V44zm20 0h22v12h-22V44zM30 62h14v12H30V62zm20 0h14v12H50V62zm20 0h14v12H70V62zm20 0h14v12H90V62zm20 0h14v12h-14V62zm20 0h36v12h-36V62z"
        />
      )
    case 'mouse':
      return (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M70 18h60c18 0 34 16 34 36v28c0 22-18 36-40 36H76c-22 0-40-14-40-36V54c0-20 16-36 34-36zm30 8v28h-8V30c0-2 6-6 8-4z"
        />
      )
    case 'mousemat':
      return (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M14 28h172v74H14V28zm14 12h144v50H28V40z"
        />
      )
    case 'headset':
      return (
        <path
          fill="currentColor"
          d="M36 70V58C36 30 62 14 100 14s64 16 64 44v12h-22V56c0-22-16-32-42-32S58 34 58 56v14H36zm-8 6h30v32H36c-8 0-8-8-8-14V76zm114 0h30v18c0 6 0 14-8 14h-22V76z"
        />
      )
    case 'headsetStand':
      return (
        <path
          fill="currentColor"
          d="M92 18h16v70H92V18zM48 88h104v12H48V88zm18 12h68v10H66V100zm46-82h36c10 0 16 8 16 16v8h-14v-6c0-4-2-8-8-8h-22V18z"
        />
      )
    case 'gamepad':
      return (
        <g fill="currentColor">
          <path d="M34 52h132c12 8 18 28 8 46-10 16-28 10-38-2H64c-10 12-28 18-38 2-10-18-4-38 8-46z" />
          <circle cx="62" cy="70" r="10" fill="#070708" />
          <circle cx="138" cy="74" r="8" fill="#070708" />
        </g>
      )
    case 'light':
      return <path fill="currentColor" d="M48 24h104v82H48V24zm14 14h76v54H62V38z" />
    case 'speaker':
      return (
        <g fill="currentColor">
          <rect x="72" y="16" width="56" height="98" />
          <circle cx="100" cy="42" r="12" fill="#070708" />
          <circle cx="100" cy="78" r="18" fill="#070708" />
        </g>
      )
    case 'virtual':
      return <path fill="currentColor" d="M100 16 132 40 132 80 100 104 68 80 68 40z" />
    case 'storage':
      return (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M24 36h152v58H24V36zm14 14h28v8H38v-8zm0 16h52v8H38v-8z"
        />
      )
    case 'case':
      return (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M58 12h84v106H58V12zm12 14h60v62H70V26zm8 74h44v8H78v-8z"
        />
      )
    case 'microphone':
      return (
        <path
          fill="currentColor"
          d="M82 16h36v48c0 14-8 24-18 24s-18-10-18-24V16zm-16 40h10v8c0 22 12 34 34 34s34-12 34-34v-8h10v8c0 24-16 42-40 44v12h-8v-12c-24-2-40-20-40-44v-8z"
        />
      )
    case 'accessory':
      return (
        <g fill="currentColor">
          <circle cx="100" cy="65" r="40" />
          <circle cx="100" cy="65" r="18" fill="#070708" />
        </g>
      )
    case 'keypad':
      return (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M58 24h84v82H58V24zm12 12h16v16H70V36zm24 0h16v16H94V36zm24 0h16v16h-16V36zM70 58h16v16H70V58zm24 0h16v16H94V58zm24 0h16v16h-16V58z"
        />
      )
    case 'unknown':
      return <path fill="currentColor" d="M100 18 148 46v48L100 122 52 94V46z" />
    default: {
      const never: never = type
      return never
    }
  }
}

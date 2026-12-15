interface EmptyStateProps {
  variant: 'checking' | 'offline' | 'empty'
  onRetry: () => void
  busy: boolean
}

export function EmptyState({ variant, onRetry, busy }: EmptyStateProps) {
  return (
    <section className="empty" role="status">
      <div className="empty-copy">
        <span className="rule" />
        <h1>{title(variant)}</h1>
        {body(variant)}
        <button type="button" className="retry" onClick={onRetry} disabled={busy || variant === 'checking'}>
          {busy || variant === 'checking' ? 'Checking…' : 'Check again'}
        </button>
      </div>
    </section>
  )
}

function title(variant: EmptyStateProps['variant']): string {
  switch (variant) {
    case 'checking':
      return 'Looking for OpenRGB'
    case 'offline':
      return 'OpenRGB isn’t running'
    case 'empty':
      return 'No devices found'
    default: {
      const never: never = variant
      return never
    }
  }
}

function body(variant: EmptyStateProps['variant']) {
  switch (variant) {
    case 'checking':
      return <p>Connecting to the SDK server on localhost:6742.</p>
    case 'offline':
      return (
        <>
          <p>
            Install OpenRGB and start it. In OpenRGB, open the SDK Server tab and press Start Server. LOOM connects
            on localhost:6742.
          </p>
          <p>
            Close <strong>Corsair iCUE</strong>, <strong>ASUS Armoury Crate</strong>, <strong>MSI Mystic Light</strong>
            , and <strong>NZXT CAM</strong> so they do not fight over the same devices.
          </p>
        </>
      )
    case 'empty':
      return (
        <>
          <p>OpenRGB is running, but it did not report any devices. Detect your hardware in OpenRGB, then check again.</p>
          <p>
            Close <strong>Corsair iCUE</strong>, <strong>ASUS Armoury Crate</strong>, <strong>MSI Mystic Light</strong>
            , and <strong>NZXT CAM</strong> so they do not fight over the same devices.
          </p>
        </>
      )
    default: {
      const never: never = variant
      return never
    }
  }
}

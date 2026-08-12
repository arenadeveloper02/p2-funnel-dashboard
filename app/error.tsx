"use client"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: '#ffffff',
        color: '#101828',
        fontFamily: '-apple-system, "Segoe UI", Inter, sans-serif',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          maxWidth: 420,
          width: '100%',
          padding: 32,
          borderRadius: 12,
          border: '1px solid #e4e7ec',
          boxShadow: '0 1px 3px rgba(16,24,40,0.06), 0 1px 2px rgba(16,24,40,0.04)',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
          boxSizing: 'border-box',
        }}
      >
        <p style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>
          We couldn&apos;t load the dashboard right now
        </p>
        <p style={{ fontSize: 14, color: '#667085', margin: 0, lineHeight: 1.5 }}>
          Something unexpected happened while preparing your dashboard. Please try again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid #e4e7ec',
            background: '#ffffff',
            fontSize: 14,
            fontWeight: 500,
            color: '#101828',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          Try again
        </button>
      </div>
    </main>
  )
}

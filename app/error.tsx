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
        background: '#F7F8F9',
        fontFamily: 'Poppins, system-ui, sans-serif',
      }}
    >
      <div
        style={{
          maxWidth: 420,
          width: '100%',
          background: '#FFFFFF',
          border: '1px solid #E2E4E9',
          borderRadius: 16,
          boxShadow: '0 2px 8px rgba(44,45,51,0.10)',
          padding: '32px 28px',
          textAlign: 'center',
          boxSizing: 'border-box',
        }}
      >
        <h1 style={{ margin: '0 0 8px', fontSize: 18, lineHeight: '26px', fontWeight: 600, color: '#2C2D33' }}>
          We couldn&apos;t load the dashboard right now
        </h1>
        <p style={{ margin: '0 0 20px', fontSize: 14, lineHeight: '22px', color: '#6D717F' }}>
          Something unexpected happened while preparing your dashboard. Please try again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            height: 36,
            padding: '0 16px',
            borderRadius: 12,
            border: 'none',
            background: '#1A73E8',
            color: '#FFFFFF',
            fontSize: 14,
            fontWeight: 500,
            fontFamily: 'inherit',
            cursor: 'pointer',
          }}
        >
          Try again
        </button>
      </div>
    </main>
  )
}

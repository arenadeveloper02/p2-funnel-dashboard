export default function NotFound() {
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
        <p style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Page not found</p>
        <p style={{ fontSize: 14, color: '#667085', margin: 0, lineHeight: 1.5 }}>
          The page you requested does not exist.
        </p>
      </div>
    </main>
  )
}

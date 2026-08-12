export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '50vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 16px',
        fontFamily: 'Poppins, system-ui, sans-serif',
      }}
    >
      <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: '#2C2D33' }}>Page not found</h1>
      <p style={{ marginTop: 8, fontSize: 14, color: '#6D717F' }}>The page you requested does not exist.</p>
    </main>
  )
}

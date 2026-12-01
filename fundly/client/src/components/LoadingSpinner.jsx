export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '28px 0', color: 'var(--text-secondary)' }}>
      <span
        style={{
          width: 18,
          height: 18,
          borderRadius: '50%',
          border: '2.5px solid var(--border-strong)',
          borderTopColor: 'var(--accent-primary)',
          display: 'inline-block',
          animation: 'spin 0.75s linear infinite',
        }}
      />
      <span style={{ fontSize: 14, fontWeight: 500 }}>{label}</span>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

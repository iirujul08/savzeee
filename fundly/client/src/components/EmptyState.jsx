export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div
      className="card"
      style={{
        textAlign: 'center',
        padding: '40px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
      }}
    >
      {Icon && (
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: 'var(--bg-muted-green)',
            color: 'var(--accent-primary)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 4,
          }}
        >
          <Icon size={22} />
        </div>
      )}
      <h3 style={{ fontSize: 17, fontWeight: 600 }}>{title}</h3>
      {description && (
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', maxWidth: 400 }}>{description}</p>
      )}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}

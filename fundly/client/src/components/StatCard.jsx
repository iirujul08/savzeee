export default function StatCard({ label, value, helper, icon: Icon, highlight = false }) {
  return (
    <div className={highlight ? 'card-muted' : 'card'}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</span>
        {Icon && (
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: highlight ? 'var(--bg-surface)' : 'var(--bg-muted-green)',
              color: 'var(--accent-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon size={17} />
          </div>
        )}
      </div>
      <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 700, fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
        {value}
      </div>
      {helper && (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{helper}</div>
      )}
    </div>
  );
}

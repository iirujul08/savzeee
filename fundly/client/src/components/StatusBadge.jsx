export default function StatusBadge({ status }) {
  const normalized = (status || '').toLowerCase();

  let cls = 'badge-neutral';
  if (['completed', 'approved', 'auto_approved', 'active', 'accepted'].includes(normalized)) {
    cls = 'badge-success';
  } else if (['pending', 'planning'].includes(normalized)) {
    cls = 'badge-warning';
  } else if (['rejected', 'no_authorization'].includes(normalized)) {
    cls = 'badge-danger';
  }

  const label = (status || 'Unknown').replace(/_/g, ' ');
  const formatted = label.charAt(0).toUpperCase() + label.slice(1);

  return <span className={`badge ${cls}`}>{formatted}</span>;
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Users, MapPin, Calendar, ArrowRight, Mail } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { formatDate, formatINR } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';
import ProgressBar from '../components/ProgressBar';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';

export default function GroupsPage() {
  const [groups, setGroups] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadData = async () => {
    try {
      const [gRes, iRes] = await Promise.all([
        api.get('/groups'),
        api.get('/invitations'),
      ]);
      setGroups(gRes.data.groups || []);
      setInvitations(iRes.data.invitations || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load trip groups.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRespond = async (invId, action) => {
    setBusyId(invId);
    setError('');
    try {
      await api.post(`/invitations/${invId}/respond`, { action });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading trip groups..." />;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Collaborative Trip Wallets</h1>
          <p className="page-subtitle">
            Pool funds with friends, configure spending permissions over your share, and settle transparently.
          </p>
        </div>
        <Link to="/groups/new" className="btn btn-primary">
          <Plus size={16} /> Create Trip Group
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Pending Invitations */}
      {invitations.length > 0 && (
        <div className="card-muted stack-md">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Mail size={18} style={{ color: 'var(--accent-primary)' }} />
            <h2 className="card-title">Pending Trip Invitations ({invitations.length})</h2>
          </div>
          <div className="grid-2">
            {invitations.map((inv) => (
              <div
                key={inv._id}
                className="card"
                style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>{inv.group?.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {inv.group?.destination} • Invited by {inv.inviter?.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                    {formatDate(inv.group?.startDate)} – {formatDate(inv.group?.endDate)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busyId === inv._id}
                    onClick={() => handleRespond(inv._id, 'accept')}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={busyId === inv._id}
                    onClick={() => handleRespond(inv._id, 'reject')}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {groups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No trip groups yet"
          description="Create a collaborative wallet for an upcoming trip and invite friends by their registered email."
          action={
            <Link to="/groups/new" className="btn btn-primary">
              <Plus size={16} /> Create Trip Group
            </Link>
          }
        />
      ) : (
        <div className="grid-2">
          {groups.map((group) => {
            const budgetProgress =
              group.targetBudget > 0
                ? Math.min(100, Math.round((group.totalContributed / group.targetBudget) * 100))
                : 0;
            return (
              <div key={group._id} className="card card-hover stack-md">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div>
                    <h3 style={{ fontSize: 18, fontWeight: 700 }}>{group.name}</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={13} /> {group.destination}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={13} /> {formatDate(group.startDate)} – {formatDate(group.endDate)}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={group.status} />
                </div>

                {group.description && (
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{group.description}</p>
                )}

                <div className="grid-3" style={{ gap: 10 }}>
                  <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-muted-green)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Available Balance</div>
                    <div className="tabular-nums" style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {formatINR(group.currentBalance)}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Total Pooled</div>
                    <div className="tabular-nums" style={{ fontSize: 16, fontWeight: 700 }}>
                      {formatINR(group.totalContributed)}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-subtle)' }}>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600 }}>Total Spent</div>
                    <div className="tabular-nums" style={{ fontSize: 16, fontWeight: 700 }}>
                      {formatINR(group.totalSpent)}
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 5 }}>
                    <span>Budget Target: {formatINR(group.targetBudget)}</span>
                    <span>{budgetProgress}% pooled</span>
                  </div>
                  <ProgressBar value={budgetProgress} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {group.members?.length || 0} member{(group.members?.length || 0) === 1 ? '' : 's'}
                  </span>
                  <Link to={`/groups/${group._id}`} className="btn btn-secondary btn-sm">
                    Open Wallet <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

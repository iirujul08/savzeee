import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Check, X, ArrowUpRight } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatINR, PERMISSION_MODE_LABELS } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';

export default function SpendingRequestsPage() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('action_needed');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadRequests = async () => {
    try {
      const { data } = await api.get('/spending');
      setRequests(data.spendingRequests || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load spending requests.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleDecision = async (reqId, action) => {
    setBusyId(reqId);
    setError('');
    setSuccessMsg('');
    try {
      const { data } = await api.post(`/spending/${reqId}/${action}`);
      if (action === 'approve') {
        setSuccessMsg(
          data.executed
            ? 'All required approvals collected — simulated spending executed and deducted!'
            : 'Your share was approved. Waiting for remaining fund owners.'
        );
      } else {
        setSuccessMsg('Spending request rejected. Zero funds were deducted.');
      }
      await loadRequests();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  const filtered = requests.filter((r) => {
    const myAlloc = r.allocations?.find((a) => (a.owner?._id || a.owner) === user?.id);
    if (filter === 'action_needed') {
      return r.status === 'pending' && myAlloc?.status === 'pending';
    }
    if (filter === 'my_requests') {
      return (r.requester?._id || r.requester) === user?.id;
    }
    return true;
  });

  if (loading) return <LoadingSpinner label="Loading spending requests..." />;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Spending Requests & Approvals</h1>
          <p className="page-subtitle">
            Review how group spending requests draw from member balances and authorize or reject requests using your funds.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      <div className="tabs">
        {[
          { id: 'action_needed', label: 'Awaiting My Approval' },
          { id: 'my_requests', label: 'Requested By Me' },
          { id: 'all', label: 'All Group Requests' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-btn ${filter === tab.id ? 'active' : ''}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No spending requests in this view"
          description={
            filter === 'action_needed'
              ? 'You have no pending spending approvals right now.'
              : 'Group spending requests will appear here with per-owner authorization details.'
          }
        />
      ) : (
        <div className="stack-md">
          {filtered.map((req) => {
            const myAlloc = req.allocations?.find(
              (a) => (a.owner?._id || a.owner) === user?.id
            );
            const canAct = req.status === 'pending' && myAlloc?.status === 'pending';

            return (
              <div key={req._id} className="card stack-md">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <StatusBadge status={req.status} />
                      <span className="badge badge-neutral">{req.category || 'Trip Expense'}</span>
                      {req.isAutoApproved && (
                        <span className="badge badge-green">Auto-Authorized</span>
                      )}
                    </div>
                    <h3 style={{ fontSize: 17, fontWeight: 700 }}>{req.purpose}</h3>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                      Requested by <strong>{req.requester?.name}</strong> in{' '}
                      <Link to={`/groups/${req.group?._id}`} style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                        {req.group?.name} <ArrowUpRight size={12} style={{ verticalAlign: 'middle' }} />
                      </Link>{' '}
                      • {formatDateTime(req.createdAt)}
                    </p>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Requested Amount</div>
                    <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700 }}>
                      {formatINR(req.amount)}
                    </div>
                  </div>
                </div>

                {/* Fund Owner Allocation Breakdown */}
                <div style={{ background: 'var(--bg-canvas)', borderRadius: 12, padding: 14, border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10 }}>
                    Fund Owner Authorization Breakdown
                  </div>
                  <div className="stack-sm">
                    {req.allocations?.map((alloc, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 13.5,
                        }}
                      >
                        <div>
                          <strong>{alloc.owner?.name}</strong>
                          <span style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: 12 }}>
                            ({PERMISSION_MODE_LABELS[alloc.authorizationMode] || alloc.authorizationMode})
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="tabular-nums" style={{ fontWeight: 700 }}>
                            {formatINR(alloc.amount)}
                          </span>
                          <StatusBadge status={alloc.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {req.status === 'rejected' && req.rejectionReason && (
                  <div style={{ fontSize: 13, color: 'var(--status-danger-text)' }}>
                    Rejection note: {req.rejectionReason}
                  </div>
                )}

                {canAct && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
                    <span style={{ fontSize: 13, color: 'var(--status-warning-text)', fontWeight: 600 }}>
                      Your authorization is required for {formatINR(myAlloc.amount)} of your contributed balance.
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyId === req._id}
                        onClick={() => handleDecision(req._id, 'approve')}
                      >
                        <Check size={15} /> Approve My Share
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === req._id}
                        onClick={() => handleDecision(req._id, 'reject')}
                      >
                        <X size={15} /> Reject Request
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

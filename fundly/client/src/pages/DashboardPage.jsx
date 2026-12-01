import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PiggyBank,
  Target,
  Users,
  Compass,
  Plus,
  ShieldAlert,
  ArrowUpRight,
  Calendar,
  Check,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import ProgressBar from '../components/ProgressBar';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatDate, formatINR, TRANSACTION_TYPE_LABELS } from '../utils/formatters';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState('');

  const fetchDashboard = async () => {
    try {
      const res = await api.get('/transactions/dashboard');
      setData(res.data);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleQuickApproval = async (requestId, decision) => {
    setActionBusy(requestId);
    try {
      await api.post(`/spending/${requestId}/${decision}`);
      await fetchDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionBusy('');
    }
  };

  const handleInvitation = async (invId, action) => {
    setActionBusy(invId);
    try {
      await api.post(`/invitations/${invId}/respond`, { action });
      await fetchDashboard();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionBusy('');
    }
  };

  if (loading) return <LoadingSpinner label="Loading your financial overview..." />;

  const stats = data?.stats || {};

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p className="page-subtitle">
            Track your personal savings targets, shared trip wallets, and spending approvals.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link to="/savings/new" className="btn btn-primary btn-sm">
            <Plus size={15} /> Create Saving Goal
          </Link>
          <Link to="/savings" className="btn btn-secondary btn-sm">
            Add Contribution
          </Link>
          <Link to="/groups/new" className="btn btn-outline btn-sm">
            <Plus size={15} /> Create Trip Group
          </Link>
          <Link to="/spending-requests" className="btn btn-outline btn-sm">
            Spending Requests
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid-4">
        <StatCard
          label="Total Personal Savings"
          value={formatINR(stats.totalPersonalSavings)}
          helper="Simulated individual reserves"
          icon={PiggyBank}
          highlight
        />
        <StatCard
          label="Active Saving Goals"
          value={stats.activeGoalsCount ?? 0}
          helper="Goals in progress"
          icon={Target}
        />
        <StatCard
          label="Total Group Contributions"
          value={formatINR(stats.totalGroupContributions)}
          helper="Across all shared wallets"
          icon={Users}
        />
        <StatCard
          label="Active Trip Wallets"
          value={stats.activeTripsCount ?? 0}
          helper="Planning or ongoing trips"
          icon={Compass}
        />
      </div>

      {/* Pending Approvals & Invitations */}
      {(data?.pendingApprovals?.length > 0 || data?.pendingInvitations?.length > 0) && (
        <div className="grid-2">
          {data?.pendingApprovals?.length > 0 && (
            <div className="card" style={{ borderColor: '#ead3a8' }}>
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldAlert size={18} style={{ color: 'var(--status-warning-text)' }} />
                  <h2 className="card-title">Pending Spending Approvals</h2>
                </div>
                <Link to="/spending-requests" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-primary)' }}>
                  View all
                </Link>
              </div>
              <div className="stack-sm">
                {data.pendingApprovals.map((req) => {
                  const mySlice = req.allocations?.find(
                    (a) => (a.owner?._id || a.owner) === user?.id
                  );
                  return (
                    <div
                      key={req._id}
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-canvas)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{req.purpose}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {req.requester?.name} • {req.group?.name}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="tabular-nums" style={{ fontWeight: 700, fontSize: 15 }}>
                            {formatINR(req.amount)}
                          </div>
                          {mySlice && (
                            <div style={{ fontSize: 11, color: 'var(--status-warning-text)', fontWeight: 600 }}>
                              Your share: {formatINR(mySlice.amount)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={actionBusy === req._id}
                          onClick={() => handleQuickApproval(req._id, 'approve')}
                        >
                          <Check size={14} /> Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={actionBusy === req._id}
                          onClick={() => handleQuickApproval(req._id, 'reject')}
                        >
                          <X size={14} /> Reject
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {data?.pendingInvitations?.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Pending Group Invitations</h2>
                <Link to="/groups" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-primary)' }}>
                  Trips & Groups
                </Link>
              </div>
              <div className="stack-sm">
                {data.pendingInvitations.map((inv) => (
                  <div
                    key={inv._id}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-canvas)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{inv.group?.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Invited by {inv.inviter?.name} • {inv.group?.destination}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={actionBusy === inv._id}
                        onClick={() => handleInvitation(inv._id, 'accept')}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={actionBusy === inv._id}
                        onClick={() => handleInvitation(inv._id, 'reject')}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Savings Goals & Upcoming Trips */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Personal Savings Goals</h2>
            <Link to="/savings" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              All goals <ArrowUpRight size={14} />
            </Link>
          </div>
          {data?.goals?.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              No savings goals yet. Create your first goal to begin tracking.
            </p>
          ) : (
            <div className="stack-md">
              {data?.goals?.map((goal) => (
                <Link
                  key={goal._id}
                  to={`/savings/${goal._id}`}
                  style={{
                    display: 'block',
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <div>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{goal.name}</span>
                      <span className="badge badge-green" style={{ marginLeft: 8 }}>{goal.category}</span>
                    </div>
                    <span className="tabular-nums" style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {goal.progressPercentage}%
                    </span>
                  </div>
                  <ProgressBar value={goal.progressPercentage} />
                  <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
                    <span>Saved: {formatINR(goal.currentAmount)}</span>
                    <span>Target: {formatINR(goal.targetAmount)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Upcoming & Active Trips</h2>
            <Link to="/groups" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              All trips <ArrowUpRight size={14} />
            </Link>
          </div>
          {data?.upcomingTrips?.length === 0 ? (
            <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
              No active trips yet. Start a collaborative group wallet with friends.
            </p>
          ) : (
            <div className="stack-md">
              {data?.upcomingTrips?.map((trip) => (
                <Link
                  key={trip._id}
                  to={`/groups/${trip._id}`}
                  style={{
                    display: 'block',
                    padding: 14,
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{trip.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                        <Calendar size={12} /> {formatDate(trip.startDate)} – {formatDate(trip.endDate)}
                      </div>
                    </div>
                    <StatusBadge status={trip.status} />
                  </div>
                  <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 8 }}>
                    <span>Wallet Balance: <strong style={{ color: 'var(--text-primary)' }}>{formatINR(trip.currentBalance)}</strong></span>
                    <span>{trip.members?.length || 0} members</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Recent Simulated Transactions</h2>
          <Link to="/transactions" style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            Full ledger <ArrowUpRight size={14} />
          </Link>
        </div>

        {data?.recentTransactions?.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>No transactions recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Details</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {data?.recentTransactions?.map((tx) => (
                  <tr key={tx._id}>
                    <td>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>
                        {TRANSACTION_TYPE_LABELS[tx.type] || tx.type}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontSize: 13.5 }}>{tx.description}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        By {tx.user?.name || 'Member'}
                      </div>
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      {formatDate(tx.createdAt)}
                    </td>
                    <td>
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700 }}>
                      {formatINR(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

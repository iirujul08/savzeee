import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Plus,
  UserPlus,
  ShieldCheck,
  Check,
  X,
  Scale,
  HeartHandshake,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  formatDateTime,
  formatINR,
  PERMISSION_MODE_LABELS,
} from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';

export default function TripDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [group, setGroup] = useState(null);
  const [contributions, setContributions] = useState([]);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [spendingRequests, setSpendingRequests] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Contribution form
  const [contribAmount, setContribAmount] = useState('');
  const [contribNote, setContribNote] = useState('');
  const [contribBusy, setContribBusy] = useState(false);

  // Invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);

  // Spending Request form
  const [spendAmount, setSpendAmount] = useState('');
  const [spendPurpose, setSpendPurpose] = useState('');
  const [spendCategory, setSpendCategory] = useState('Accommodation');
  const [spendBusy, setSpendBusy] = useState(false);

  // Permission Modal state
  const [permModalOpen, setPermModalOpen] = useState(false);
  const [permTargetMember, setPermTargetMember] = useState(null);
  const [permMode, setPermMode] = useState('ASK_EVERY_TIME');
  const [permMaxTx, setPermMaxTx] = useState('5');
  const [permMaxAmount, setPermMaxAmount] = useState('1000');
  const [permBusy, setPermBusy] = useState(false);

  // Settlement state
  const [settlementPolicy, setSettlementPolicy] = useState('proportional');
  const [settlementPreview, setSettlementPreview] = useState(null);
  const [settleConfirmOpen, setSettleConfirmOpen] = useState(false);
  const [settling, setSettling] = useState(false);

  const loadGroupDetails = async () => {
    try {
      const [groupRes, permRes] = await Promise.all([
        api.get(`/groups/${id}`),
        api.get(`/groups/${id}/permissions`),
      ]);
      setGroup(groupRes.data.group);
      setContributions(groupRes.data.contributions || []);
      setPendingInvitations(groupRes.data.pendingInvitations || []);
      setSpendingRequests(groupRes.data.spendingRequests || []);
      setPermissions(permRes.data.permissions || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load trip wallet.'));
    } finally {
      setLoading(false);
    }
  };

  const loadSettlement = async (policy) => {
    try {
      const { data } = await api.get(`/groups/${id}/settlement`, {
        params: { policy },
      });
      setSettlementPreview(data.settlement);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadGroupDetails();
  }, [id]);

  useEffect(() => {
    if (activeTab === 'settlement' && group) {
      loadSettlement(settlementPolicy);
    }
  }, [activeTab, settlementPolicy, group?.status, group?.currentBalance]);

  const clearBanners = () => {
    setError('');
    setSuccessMsg('');
  };

  const handleContribution = async (e) => {
    e.preventDefault();
    clearBanners();
    setContribBusy(true);
    try {
      await api.post(`/groups/${id}/contributions`, {
        amount: Number(contribAmount),
        note: contribNote,
      });
      setSuccessMsg(`Added simulated contribution of ${formatINR(contribAmount)}.`);
      setContribAmount('');
      setContribNote('');
      await loadGroupDetails();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setContribBusy(false);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    clearBanners();
    setInviteBusy(true);
    try {
      await api.post(`/groups/${id}/invitations`, { email: inviteEmail });
      setSuccessMsg(`Invitation sent to ${inviteEmail}.`);
      setInviteEmail('');
      await loadGroupDetails();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setInviteBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    clearBanners();
    try {
      await api.patch(`/groups/${id}/status`, { status: nextStatus });
      setSuccessMsg(`Trip status updated to ${nextStatus}.`);
      await loadGroupDetails();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openPermissionModal = (memberObj) => {
    const existing = permissions.find(
      (p) =>
        (p.owner?._id || p.owner) === user?.id &&
        (p.grantee?._id || p.grantee) === memberObj.user._id
    );
    setPermTargetMember(memberObj.user);
    setPermMode(existing?.mode || 'ASK_EVERY_TIME');
    setPermMaxTx(existing?.maxTransactions ? String(existing.maxTransactions) : '5');
    setPermMaxAmount(existing?.maxAmountPerTx ? String(existing.maxAmountPerTx) : '1000');
    setPermModalOpen(true);
  };

  const handleSavePermission = async (e) => {
    e.preventDefault();
    if (!permTargetMember) return;
    clearBanners();
    setPermBusy(true);
    try {
      const payload = {
        granteeId: permTargetMember._id,
        mode: permMode,
      };
      if (permMode === 'LIMITED_TRANSACTIONS') {
        payload.maxTransactions = Number(permMaxTx);
        if (permMaxAmount) payload.maxAmountPerTx = Number(permMaxAmount);
      } else if (permMode === 'AMOUNT_LIMITED') {
        payload.maxAmountPerTx = Number(permMaxAmount);
        if (permMaxTx) payload.maxTransactions = Number(permMaxTx);
      }

      await api.post(`/groups/${id}/permissions`, payload);
      setPermModalOpen(false);
      setSuccessMsg(`Updated spending permission for ${permTargetMember.name}.`);
      await loadGroupDetails();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setPermBusy(false);
    }
  };

  const handleRevokePermission = async (permId, granteeName) => {
    clearBanners();
    try {
      await api.delete(`/permissions/${permId}`);
      setSuccessMsg(`Revoked pre-authorization for ${granteeName}.`);
      await loadGroupDetails();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleCreateSpending = async (e) => {
    e.preventDefault();
    clearBanners();
    setSpendBusy(true);
    try {
      const { data } = await api.post(`/groups/${id}/spending`, {
        amount: Number(spendAmount),
        purpose: spendPurpose,
        category: spendCategory,
      });
      setSuccessMsg(
        data.autoExecuted
          ? `Spending of ${formatINR(spendAmount)} was auto-authorized and executed!`
          : `Spending request created and sent to affected fund owners for approval.`
      );
      setSpendAmount('');
      setSpendPurpose('');
      await loadGroupDetails();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSpendBusy(false);
    }
  };

  const handleSpendingDecision = async (reqId, action) => {
    clearBanners();
    try {
      const { data } = await api.post(`/spending/${reqId}/${action}`);
      if (action === 'approve') {
        setSuccessMsg(
          data.executed
            ? 'All required approvals satisfied — spending executed!'
            : 'Your share was approved.'
        );
      } else {
        setSuccessMsg('Spending request rejected. No funds were deducted.');
      }
      await loadGroupDetails();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleFinalizeSettlement = async () => {
    clearBanners();
    setSettling(true);
    try {
      await api.post(`/groups/${id}/settle`, { policy: settlementPolicy });
      setSettleConfirmOpen(false);
      setSuccessMsg('Trip completed and settled! Simulated settlement ledger recorded.');
      await loadGroupDetails();
      await loadSettlement(settlementPolicy);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSettling(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading trip wallet..." />;
  if (!group) {
    return (
      <div className="stack-md">
        <div className="alert alert-error">{error || 'Trip group not found.'}</div>
        <Link to="/groups" className="btn btn-outline btn-sm" style={{ width: 'fit-content' }}>
          Back to Trips & Groups
        </Link>
      </div>
    );
  }

  const myMembership = group.members.find(
    (m) => (m.user?._id || m.user) === user?.id
  );
  const isAdmin = myMembership?.role === 'admin';
  const isCompleted = group.status === 'Completed';
  const otherMembers = group.members.filter(
    (m) => (m.user?._id || m.user) !== user?.id
  );

  return (
    <div className="stack-lg">
      <div>
        <Link to="/groups" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
          <ArrowLeft size={15} /> Back to Trips & Groups
        </Link>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <StatusBadge status={group.status} />
              {isAdmin && <span className="badge badge-green">Group Admin</span>}
            </div>
            <h1 className="page-title">{group.name}</h1>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={14} /> {group.destination}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Calendar size={14} /> {formatDate(group.startDate)} – {formatDate(group.endDate)}
              </span>
            </div>
          </div>

          {isAdmin && !isCompleted && (
            <div style={{ display: 'flex', gap: 8 }}>
              {group.status === 'Planning' && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleStatusChange('Active')}>
                  Mark Trip Active
                </button>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('settlement')}>
                Settle & Complete Trip
              </button>
            </div>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      {/* Top Wallet KPIs */}
      <div className="grid-4">
        <div className="card-muted">
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>Group Wallet Balance</div>
          <div className="tabular-nums" style={{ fontSize: 23, fontWeight: 700, color: 'var(--accent-primary)', marginTop: 4 }}>
            {formatINR(group.currentBalance)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>Available simulated funds</div>
        </div>
        <div className="card">
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>Total Contributed</div>
          <div className="tabular-nums" style={{ fontSize: 23, fontWeight: 700, marginTop: 4 }}>
            {formatINR(group.totalContributed)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>Target: {formatINR(group.targetBudget)}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>Total Approved Spend</div>
          <div className="tabular-nums" style={{ fontSize: 23, fontWeight: 700, marginTop: 4 }}>
            {formatINR(group.totalSpent)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>Authorized expenses</div>
        </div>
        <div className="card">
          <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>Your Unspent Share</div>
          <div className="tabular-nums" style={{ fontSize: 23, fontWeight: 700, marginTop: 4 }}>
            {formatINR(myMembership?.remainingBalance || 0)}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
            Pooled: {formatINR(myMembership?.totalContributed || 0)}
          </div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="tabs">
        {[
          { id: 'overview', label: 'Members & Contributions' },
          { id: 'permissions', label: 'Spending Permissions' },
          { id: 'spending', label: `Spending Requests (${spendingRequests.length})` },
          { id: 'settlement', label: 'Trip Settlement' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Overview & Contributions */}
      {activeTab === 'overview' && (
        <div className="stack-lg">
          <div className="grid-2">
            {/* Member Wallet Ledger */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Member Contributions & Balances</h2>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th style={{ textAlign: 'right' }}>Contributed</th>
                      <th style={{ textAlign: 'right' }}>Spent</th>
                      <th style={{ textAlign: 'right' }}>Remaining</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.members.map((m) => (
                      <tr key={m.user._id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{m.user.name}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {m.role === 'admin' ? 'Admin' : 'Member'}
                          </div>
                        </td>
                        <td className="tabular-nums" style={{ textAlign: 'right' }}>
                          {formatINR(m.totalContributed)}
                        </td>
                        <td className="tabular-nums" style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                          {formatINR(m.totalSpent)}
                        </td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent-primary)' }}>
                          {formatINR(m.remainingBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Add Contribution & Invite Member */}
            <div className="stack-md">
              {!isCompleted ? (
                <>
                  <div className="card stack-md">
                    <h2 className="card-title">Add Simulated Contribution</h2>
                    <form onSubmit={handleContribution} className="stack-sm">
                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label" htmlFor="grp-contrib-amt">Amount (₹)</label>
                          <input
                            id="grp-contrib-amt"
                            type="number"
                            min="1"
                            step="0.01"
                            className="form-control"
                            placeholder="e.g. 2000"
                            value={contribAmount}
                            onChange={(e) => setContribAmount(e.target.value)}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label" htmlFor="grp-contrib-note">Note (Optional)</label>
                          <input
                            id="grp-contrib-note"
                            type="text"
                            className="form-control"
                            placeholder="Hotel top-up"
                            value={contribNote}
                            onChange={(e) => setContribNote(e.target.value)}
                          />
                        </div>
                      </div>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={contribBusy} style={{ width: 'fit-content' }}>
                        <Plus size={15} /> {contribBusy ? 'Contributing...' : 'Contribute to Group Wallet'}
                      </button>
                    </form>
                  </div>

                  <div className="card stack-md">
                    <h2 className="card-title">Invite Member by Email</h2>
                    <form onSubmit={handleInvite} style={{ display: 'flex', gap: 10 }}>
                      <input
                        type="email"
                        className="form-control"
                        placeholder="friend@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        required
                      />
                      <button type="submit" className="btn btn-secondary" disabled={inviteBusy}>
                        <UserPlus size={15} /> {inviteBusy ? 'Sending...' : 'Invite'}
                      </button>
                    </form>
                    {pendingInvitations.length > 0 && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        Pending invites: {pendingInvitations.map((inv) => inv.inviteeEmail).join(', ')}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="card-muted">
                  <strong>Trip Completed</strong>
                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Contributions, invitations, and new spending requests are locked after trip settlement.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Contribution History */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Contribution History ({contributions.length})</h2>
            </div>
            {contributions.length === 0 ? (
              <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>No contributions yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Note</th>
                      <th>Date & Time</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {contributions.map((c) => (
                      <tr key={c._id}>
                        <td style={{ fontWeight: 600 }}>{c.user?.name}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{c.note}</td>
                        <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{formatDateTime(c.createdAt)}</td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent-primary)' }}>
                          +{formatINR(c.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Spending Permissions */}
      {activeTab === 'permissions' && (
        <div className="stack-lg">
          <div className="card-muted" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <ShieldCheck size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>How Fundly Spending Authorization Works</strong>
              <p style={{ marginTop: 4 }}>
                Every member controls permissions over their own contributed funds. Even the group admin cannot spend your money without either an active pre-authorization rule or your manual approval on each request.
              </p>
            </div>
          </div>

          <div className="grid-2">
            {/* Permissions YOU control */}
            <div className="card stack-md">
              <h2 className="card-title">Rules You Set on Your Funds</h2>
              {otherMembers.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  Invite other members to configure spending permissions for them.
                </p>
              ) : (
                <div className="stack-sm">
                  {otherMembers.map((m) => {
                    const perm = permissions.find(
                      (p) =>
                        (p.owner?._id || p.owner) === user?.id &&
                        (p.grantee?._id || p.grantee) === m.user._id
                    );
                    const mode = perm?.mode || 'ASK_EVERY_TIME';

                    return (
                      <div
                        key={m.user._id}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div>
                            <div style={{ fontWeight: 700 }}>{m.user.name}</div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.user.email}</div>
                          </div>
                          <StatusBadge status={mode === 'NO_AUTHORIZATION' ? 'no_authorization' : mode === 'ASK_EVERY_TIME' ? 'pending' : 'active'} />
                        </div>

                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          Current Rule: <strong>{PERMISSION_MODE_LABELS[mode]}</strong>
                          {mode === 'LIMITED_TRANSACTIONS' && perm?.maxTransactions && (
                            <span> ({perm.usedTransactions}/{perm.maxTransactions} transactions used)</span>
                          )}
                          {mode === 'AMOUNT_LIMITED' && perm?.maxAmountPerTx && (
                            <span> (Up to {formatINR(perm.maxAmountPerTx)} per tx)</span>
                          )}
                        </div>

                        {!isCompleted && (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openPermissionModal(m)}
                            >
                              Configure Permission
                            </button>
                            {perm && perm.isActive && mode !== 'ASK_EVERY_TIME' && (
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleRevokePermission(perm._id, m.user.name)}
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Permissions others granted TO YOU */}
            <div className="card stack-md">
              <h2 className="card-title">Permissions Granted to You</h2>
              {otherMembers.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  No other members in this group yet.
                </p>
              ) : (
                <div className="stack-sm">
                  {otherMembers.map((m) => {
                    const perm = permissions.find(
                      (p) =>
                        (p.owner?._id || p.owner) === m.user._id &&
                        (p.grantee?._id || p.grantee) === user?.id
                    );
                    const mode = perm?.mode || 'ASK_EVERY_TIME';
                    return (
                      <div
                        key={m.user._id}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          border: '1px solid var(--border-subtle)',
                          background: 'var(--bg-canvas)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{m.user.name}</strong>
                          <span className="badge badge-neutral">{PERMISSION_MODE_LABELS[mode]}</span>
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6 }}>
                          {mode === 'LIMITED_TRANSACTIONS' && perm?.maxTransactions
                            ? `Pre-authorized for ${perm.maxTransactions - perm.usedTransactions} remaining of ${perm.maxTransactions} transactions.`
                            : mode === 'AMOUNT_LIMITED' && perm?.maxAmountPerTx
                            ? `Auto-approved up to ${formatINR(perm.maxAmountPerTx)} per transaction.`
                            : mode === 'NO_AUTHORIZATION'
                            ? 'Authorization revoked. Every spend requires manual approval.'
                            : 'Requires manual approval whenever your request uses their balance.'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Spending Requests */}
      {activeTab === 'spending' && (
        <div className="stack-lg">
          {!isCompleted && (
            <div className="card stack-md">
              <div>
                <h2 className="card-title">New Group Spending Request</h2>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                  Your own unspent balance is used first. Any remainder checks other members' permissions and requests approval if needed.
                </p>
              </div>
              <form onSubmit={handleCreateSpending} className="stack-md">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="spend-amt">Amount (₹)</label>
                    <input
                      id="spend-amt"
                      type="number"
                      min="1"
                      step="0.01"
                      className="form-control"
                      placeholder="e.g. 2000"
                      value={spendAmount}
                      onChange={(e) => setSpendAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="spend-cat">Expense Category</label>
                    <select
                      id="spend-cat"
                      className="form-control"
                      value={spendCategory}
                      onChange={(e) => setSpendCategory(e.target.value)}
                    >
                      <option value="Accommodation">Accommodation</option>
                      <option value="Transport">Transport</option>
                      <option value="Food & Dining">Food & Dining</option>
                      <option value="Activities">Activities</option>
                      <option value="Trip Expense">Other Trip Expense</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="spend-purpose">Purpose</label>
                  <input
                    id="spend-purpose"
                    type="text"
                    className="form-control"
                    placeholder="e.g. Hotel booking deposit for 2 nights"
                    value={spendPurpose}
                    onChange={(e) => setSpendPurpose(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={spendBusy} style={{ width: 'fit-content' }}>
                  {spendBusy ? 'Submitting Request...' : 'Submit Spending Request'}
                </button>
              </form>
            </div>
          )}

          <div className="stack-md">
            {spendingRequests.length === 0 ? (
              <div className="card">
                <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  No spending requests in this trip yet.
                </p>
              </div>
            ) : (
              spendingRequests.map((req) => {
                const myAlloc = req.allocations?.find(
                  (a) => (a.owner?._id || a.owner) === user?.id
                );
                const canAct = req.status === 'pending' && myAlloc?.status === 'pending';

                return (
                  <div key={req._id} className="card stack-md">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <StatusBadge status={req.status} />
                          <span className="badge badge-neutral">{req.category}</span>
                        </div>
                        <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>{req.purpose}</h3>
                        <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          Requested by <strong>{req.requester?.name}</strong> • {formatDateTime(req.createdAt)}
                        </p>
                      </div>
                      <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700 }}>
                        {formatINR(req.amount)}
                      </div>
                    </div>

                    <div style={{ background: 'var(--bg-canvas)', borderRadius: 10, padding: 12, border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 8 }}>
                        Affected Fund Owners
                      </div>
                      <div className="stack-sm">
                        {req.allocations.map((a, i) => (
                          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                            <span>
                              <strong>{a.owner?.name}</strong>{' '}
                              <span style={{ color: 'var(--text-muted)' }}>
                                ({PERMISSION_MODE_LABELS[a.authorizationMode] || a.authorizationMode})
                              </span>
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span className="tabular-nums" style={{ fontWeight: 700 }}>{formatINR(a.amount)}</span>
                              <StatusBadge status={a.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {canAct && (
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSpendingDecision(req._id, 'approve')}
                        >
                          <Check size={14} /> Approve My Share ({formatINR(myAlloc.amount)})
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleSpendingDecision(req._id, 'reject')}
                        >
                          <X size={14} /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Trip Settlement */}
      {activeTab === 'settlement' && (
        <div className="card stack-lg">
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Scale size={18} />
                {isCompleted ? 'Final Trip Settlement Summary' : 'Trip Completion & Settlement Preview'}
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                Remaining balances under ₹50 are allocated to simulated charity; ₹50 or more are refunded per the selected policy.
              </p>
            </div>

            {!isCompleted && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label className="form-label" htmlFor="settle-policy" style={{ margin: 0 }}>Policy:</label>
                <select
                  id="settle-policy"
                  className="form-control"
                  style={{ width: 'auto' }}
                  value={settlementPolicy}
                  onChange={(e) => setSettlementPolicy(e.target.value)}
                >
                  <option value="proportional">Proportional (Unspent Balance)</option>
                  <option value="equal">Equal Split</option>
                </select>
              </div>
            )}
          </div>

          {settlementPreview && (
            <>
              <div className="grid-3">
                <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-subtle)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Original Contributions</div>
                  <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>
                    {formatINR(settlementPreview.totalContributed)}
                  </div>
                </div>
                <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-subtle)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Total Spending</div>
                  <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>
                    {formatINR(settlementPreview.totalSpent)}
                  </div>
                </div>
                <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-muted-green)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Remaining Pool</div>
                  <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent-primary)', marginTop: 4 }}>
                    {formatINR(settlementPreview.remainingPool)}
                  </div>
                </div>
              </div>

              {settlementPreview.charityAllocated && (
                <div className="alert alert-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <HeartHandshake size={20} />
                    <div>
                      <strong>Charity Rule Applied (&lt; ₹50):</strong>{' '}
                      {settlementPreview.charityNote}
                    </div>
                  </div>
                  <strong className="tabular-nums">{formatINR(settlementPreview.charityAmount)}</strong>
                </div>
              )}

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th style={{ textAlign: 'right' }}>Original Contribution</th>
                      <th style={{ textAlign: 'right' }}>Total Spent</th>
                      <th style={{ textAlign: 'right' }}>Unspent Balance</th>
                      <th style={{ textAlign: 'right' }}>Settlement Refund</th>
                    </tr>
                  </thead>
                  <tbody>
                    {settlementPreview.memberBreakdown?.map((row, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{row.user?.name || 'Member'}</td>
                        <td className="tabular-nums" style={{ textAlign: 'right' }}>{formatINR(row.originalContributed)}</td>
                        <td className="tabular-nums" style={{ textAlign: 'right' }}>{formatINR(row.totalSpent)}</td>
                        <td className="tabular-nums" style={{ textAlign: 'right' }}>{formatINR(row.unspentBalance)}</td>
                        <td className="tabular-nums" style={{ textAlign: 'right', fontWeight: 700, color: 'var(--accent-primary)' }}>
                          {formatINR(row.refundAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {!isCompleted && isAdmin && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setSettleConfirmOpen(true)}
                  >
                    Finalize & Complete Trip Settlement
                  </button>
                </div>
              )}

              {!isCompleted && !isAdmin && (
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  Only the group admin can finalize and execute trip settlement.
                </p>
              )}
            </>
          )}
        </div>
      )}

      {/* Permission Configuration Modal */}
      <Modal
        isOpen={permModalOpen}
        onClose={() => setPermModalOpen(false)}
        title={`Configure Permission for ${permTargetMember?.name || ''}`}
        subtitle="Control how this member may spend from your contributed balance in this group."
      >
        <form onSubmit={handleSavePermission} className="stack-md">
          <div className="form-group">
            <label className="form-label">Authorization Mode</label>
            <select
              className="form-control"
              value={permMode}
              onChange={(e) => setPermMode(e.target.value)}
            >
              <option value="ASK_EVERY_TIME">Mode 1: Ask Every Time (Manual approval required)</option>
              <option value="LIMITED_TRANSACTIONS">Mode 2: Limited Transactions (Auto-approve N requests)</option>
              <option value="AMOUNT_LIMITED">Mode 3: Amount-Limited (Cap ₹ per transaction)</option>
              <option value="NO_AUTHORIZATION">Mode 4: No Authorization (Revoked)</option>
            </select>
          </div>

          {permMode === 'LIMITED_TRANSACTIONS' && (
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Max Authorized Transactions</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  className="form-control"
                  value={permMaxTx}
                  onChange={(e) => setPermMaxTx(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Optional Cap per Tx (₹)</label>
                <input
                  type="number"
                  min="1"
                  className="form-control"
                  placeholder="Optional"
                  value={permMaxAmount}
                  onChange={(e) => setPermMaxAmount(e.target.value)}
                />
              </div>
            </div>
          )}

          {permMode === 'AMOUNT_LIMITED' && (
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Max Amount per Transaction (₹)</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  className="form-control"
                  value={permMaxAmount}
                  onChange={(e) => setPermMaxAmount(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Optional Max Transactions</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  className="form-control"
                  placeholder="Optional"
                  value={permMaxTx}
                  onChange={(e) => setPermMaxTx(e.target.value)}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={() => setPermModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={permBusy}>
              {permBusy ? 'Saving...' : 'Save Permission Rule'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Settlement Confirmation Modal */}
      <Modal
        isOpen={settleConfirmOpen}
        onClose={() => setSettleConfirmOpen(false)}
        title="Confirm Trip Completion & Settlement"
        subtitle={`This will mark "${group.name}" as Completed, lock new spending requests, and record simulated ${settlementPreview?.charityAllocated ? 'charity allocation' : `${settlementPolicy} refunds`}.`}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={() => setSettleConfirmOpen(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={settling} onClick={handleFinalizeSettlement}>
            {settling ? 'Finalizing...' : 'Confirm & Settle Trip'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

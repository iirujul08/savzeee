import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Plus, Calendar } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { formatDate, formatDateTime, formatINR, GOAL_CATEGORIES } from '../utils/formatters';
import ProgressBar from '../components/ProgressBar';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';

export default function GoalDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [goal, setGoal] = useState(null);
  const [contributions, setContributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Add contribution state
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit & Delete modals
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadGoal = async () => {
    try {
      const { data } = await api.get(`/goals/${id}`);
      setGoal(data.goal);
      setContributions(data.contributions || []);
      setEditForm({
        name: data.goal.name,
        category: data.goal.category,
        targetAmount: data.goal.targetAmount,
        deadline: data.goal.deadline ? data.goal.deadline.slice(0, 10) : '',
        description: data.goal.description || '',
      });
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to load savings goal.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoal();
  }, [id]);

  const handleAddContribution = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setAdding(true);
    try {
      await api.post(`/goals/${id}/contributions`, {
        amount: Number(amount),
        note,
      });
      setSuccessMsg(`Simulated deposit of ${formatINR(amount)} recorded.`);
      setAmount('');
      setNote('');
      await loadGoal();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    setError('');
    try {
      await api.put(`/goals/${id}`, {
        ...editForm,
        targetAmount: Number(editForm.targetAmount),
        deadline: editForm.deadline || null,
      });
      setEditOpen(false);
      setSuccessMsg('Goal details updated.');
      await loadGoal();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/goals/${id}`);
      navigate('/savings');
    } catch (err) {
      setError(getErrorMessage(err));
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading goal details..." />;
  if (!goal) {
    return (
      <div className="stack-md">
        <div className="alert alert-error">{error || 'Goal not found.'}</div>
        <Link to="/savings" className="btn btn-outline btn-sm" style={{ width: 'fit-content' }}>
          Back to Personal Savings
        </Link>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <div>
        <Link to="/savings" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
          <ArrowLeft size={15} /> Back to Personal Savings
        </Link>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <span className="badge badge-green">{goal.category}</span>
              <StatusBadge status={goal.status} />
            </div>
            <h1 className="page-title">{goal.name}</h1>
            {goal.description && <p className="page-subtitle">{goal.description}</p>}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditOpen(true)}>
              <Pencil size={14} /> Edit Goal
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      <div className="grid-2">
        {/* Progress Summary */}
        <div className="card stack-md">
          <h2 className="card-title">Goal Progress</h2>
          <div className="grid-2" style={{ gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-muted-green)' }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Current Savings</div>
              <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent-primary)', marginTop: 4 }}>
                {formatINR(goal.currentAmount)}
              </div>
            </div>
            <div style={{ padding: 14, borderRadius: 12, background: 'var(--bg-subtle)' }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>Remaining</div>
              <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {formatINR(goal.remainingAmount)}
              </div>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span>Target: <strong className="tabular-nums">{formatINR(goal.targetAmount)}</strong></span>
              <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>
                {goal.progressPercentage}% Complete
              </span>
            </div>
            <ProgressBar value={goal.progressPercentage} height={11} />
          </div>

          {goal.deadline && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
              <Calendar size={14} /> Target Deadline: <strong>{formatDate(goal.deadline)}</strong>
            </div>
          )}
        </div>

        {/* Add Simulated Contribution */}
        <div className="card stack-md">
          <div>
            <h2 className="card-title">Add Simulated Contribution</h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
              No real money is transferred. Balances update instantly via backend validation.
            </p>
          </div>
          <form onSubmit={handleAddContribution} className="stack-md">
            <div className="form-group">
              <label className="form-label" htmlFor="contrib-amount">Amount (₹)</label>
              <input
                id="contrib-amount"
                type="number"
                min="1"
                step="0.01"
                className="form-control"
                placeholder="e.g. 5000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="contrib-note">Note (Optional)</label>
              <input
                id="contrib-note"
                type="text"
                className="form-control"
                placeholder="Monthly deposit"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={adding}>
              <Plus size={16} />
              {adding ? 'Recording...' : 'Add Simulated Contribution'}
            </button>
          </form>
        </div>
      </div>

      {/* Contribution History */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Contribution History ({contributions.length})</h2>
        </div>
        {contributions.length === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
            No contributions added yet. Make your first simulated deposit above.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Note</th>
                  <th>Mode</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {contributions.map((c) => (
                  <tr key={c._id}>
                    <td style={{ fontSize: 13 }}>{formatDateTime(c.createdAt)}</td>
                    <td style={{ fontSize: 13.5 }}>{c.note || 'Simulated deposit'}</td>
                    <td><span className="badge badge-neutral">Simulated</span></td>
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

      {/* Edit Modal */}
      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Savings Goal"
      >
        <form onSubmit={handleSaveEdit} className="stack-md">
          <div className="form-group">
            <label className="form-label">Goal Name</label>
            <input
              type="text"
              className="form-control"
              value={editForm.name || ''}
              onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Category</label>
              <select
                className="form-control"
                value={editForm.category || 'Custom'}
                onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
              >
                {GOAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Target Amount (₹)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                className="form-control"
                value={editForm.targetAmount || ''}
                onChange={(e) => setEditForm((p) => ({ ...p, targetAmount: e.target.value }))}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Deadline</label>
            <input
              type="date"
              className="form-control"
              value={editForm.deadline || ''}
              onChange={(e) => setEditForm((p) => ({ ...p, deadline: e.target.value }))}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              rows={3}
              className="form-control"
              value={editForm.description || ''}
              onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={() => setEditOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete Savings Goal?"
        subtitle={`Are you sure you want to permanently delete "${goal.name}" and its contribution log?`}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={() => setDeleteOpen(false)}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" disabled={deleting} onClick={handleDelete}>
            {deleting ? 'Deleting...' : 'Yes, Delete Goal'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

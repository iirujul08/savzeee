import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, PiggyBank, Calendar, ArrowRight } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { formatDate, formatINR, GOAL_CATEGORIES } from '../utils/formatters';
import ProgressBar from '../components/ProgressBar';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';

export default function PersonalSavingsPage() {
  const [goals, setGoals] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Quick contribute modal state
  const [activeGoal, setActiveGoal] = useState(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribNote, setContribNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadGoals = async () => {
    try {
      const { data } = await api.get('/goals');
      setGoals(data.goals || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load savings goals.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const handleQuickContribute = async (e) => {
    e.preventDefault();
    if (!activeGoal) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/goals/${activeGoal._id}/contributions`, {
        amount: Number(contribAmount),
        note: contribNote,
      });
      setSuccessMsg(`Added simulated contribution of ${formatINR(contribAmount)} to "${activeGoal.name}".`);
      setActiveGoal(null);
      setContribAmount('');
      setContribNote('');
      await loadGoals();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredGoals =
    selectedCategory === 'All'
      ? goals
      : goals.filter((g) => g.category === selectedCategory);

  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);

  if (loading) return <LoadingSpinner label="Loading personal savings..." />;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Personal Savings Goals</h1>
          <p className="page-subtitle">
            Simulated goal-based savings • Saved {formatINR(totalSaved)} of {formatINR(totalTarget)} total targets
          </p>
        </div>
        <Link to="/savings/new" className="btn btn-primary">
          <Plus size={16} /> Create Savings Goal
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && (
        <div className="alert alert-success">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg('')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>
            ×
          </button>
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="tabs">
        {['All', ...GOAL_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            className={`tab-btn ${selectedCategory === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredGoals.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title={selectedCategory === 'All' ? 'No savings goals yet' : `No goals in ${selectedCategory}`}
          description="Set a target amount and track your simulated deposits with clear progress bars."
          action={
            <Link to="/savings/new" className="btn btn-primary">
              <Plus size={16} /> Create Savings Goal
            </Link>
          }
        />
      ) : (
        <div className="grid-3">
          {filteredGoals.map((goal) => (
            <div key={goal._id} className="card card-hover stack-md" style={{ justifyContent: 'space-between' }}>
              <div className="stack-sm">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-green">{goal.category}</span>
                  <StatusBadge status={goal.status} />
                </div>

                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700 }}>{goal.name}</h3>
                  {goal.description && (
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {goal.description}
                    </p>
                  )}
                </div>

                <div style={{ marginTop: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                    <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {formatINR(goal.currentAmount)}
                    </span>
                    <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {goal.progressPercentage}% of {formatINR(goal.targetAmount)}
                    </span>
                  </div>
                  <ProgressBar value={goal.progressPercentage} />
                  <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                    <span>Remaining: {formatINR(goal.remainingAmount)}</span>
                    {goal.deadline && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={12} /> {formatDate(goal.deadline)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, paddingTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setActiveGoal(goal);
                    setContribAmount('');
                    setContribNote('');
                  }}
                >
                  + Add Deposit
                </button>
                <Link to={`/savings/${goal._id}`} className="btn btn-outline btn-sm">
                  Details <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(activeGoal)}
        onClose={() => setActiveGoal(null)}
        title={`Contribute to ${activeGoal?.name || ''}`}
        subtitle="Add a simulated deposit in INR to your savings goal."
      >
        <form onSubmit={handleQuickContribute} className="stack-md">
          <div className="form-group">
            <label className="form-label" htmlFor="quick-contrib-amt">Amount (₹)</label>
            <input
              id="quick-contrib-amt"
              type="number"
              min="1"
              step="0.01"
              className="form-control"
              placeholder="e.g. 5000"
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="quick-contrib-note">Note (Optional)</label>
            <input
              id="quick-contrib-note"
              type="text"
              className="form-control"
              placeholder="Monthly savings transfer"
              value={contribNote}
              onChange={(e) => setContribNote(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-outline" onClick={() => setActiveGoal(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Confirm Simulated Deposit'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Target } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { GOAL_CATEGORIES } from '../utils/formatters';

export default function CreateGoalPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    category: 'Trips',
    targetAmount: '',
    deadline: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (Number(form.targetAmount) <= 0) {
      setError('Target amount must be greater than ₹0.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/goals', {
        ...form,
        targetAmount: Number(form.targetAmount),
        deadline: form.deadline || null,
      });
      navigate(`/savings/${data.goal._id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stack-lg" style={{ maxWidth: 680 }}>
      <div>
        <Link to="/savings" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
          <ArrowLeft size={15} /> Back to Personal Savings
        </Link>
        <h1 className="page-title">Create Savings Goal</h1>
        <p className="page-subtitle">Define a personal target in INR and track simulated deposits toward it.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form onSubmit={handleSubmit} className="stack-md">
          <div className="form-group">
            <label className="form-label" htmlFor="goal-name">Goal Name</label>
            <input
              id="goal-name"
              name="name"
              type="text"
              className="form-control"
              placeholder="e.g. New Bike, Ladakh Trip, Emergency Fund"
              value={form.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="goal-category">Category</label>
              <select
                id="goal-category"
                name="category"
                className="form-control"
                value={form.category}
                onChange={handleChange}
              >
                {GOAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="goal-target">Target Amount (₹)</label>
              <input
                id="goal-target"
                name="targetAmount"
                type="number"
                min="1"
                step="0.01"
                className="form-control"
                placeholder="100000"
                value={form.targetAmount}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="goal-deadline">Target Deadline (Optional)</label>
            <input
              id="goal-deadline"
              name="deadline"
              type="date"
              className="form-control"
              value={form.deadline}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="goal-desc">Description (Optional)</label>
            <textarea
              id="goal-desc"
              name="description"
              rows={3}
              className="form-control"
              placeholder="Why are you saving for this goal?"
              value={form.description}
              onChange={handleChange}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 6 }}>
            <Link to="/savings" className="btn btn-outline">Cancel</Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Target size={16} />
              {submitting ? 'Creating Goal...' : 'Create Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

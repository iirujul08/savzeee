import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';

export default function CreateGroupPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    destination: '',
    startDate: '',
    endDate: '',
    targetBudget: '',
    status: 'Planning',
    description: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.endDate < form.startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/groups', {
        ...form,
        targetBudget: Number(form.targetBudget),
      });
      navigate(`/groups/${data.group._id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="stack-lg" style={{ maxWidth: 680 }}>
      <div>
        <Link to="/groups" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
          <ArrowLeft size={15} /> Back to Trips & Groups
        </Link>
        <h1 className="page-title">Create Trip Group</h1>
        <p className="page-subtitle">
          Set up a collaborative trip wallet. Once created, invite friends via their Fundly email.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <form onSubmit={handleSubmit} className="stack-md">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="grp-name">Trip Name</label>
              <input
                id="grp-name"
                name="name"
                type="text"
                className="form-control"
                placeholder="e.g. Goa Beach Escape"
                value={form.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="grp-dest">Destination</label>
              <input
                id="grp-dest"
                name="destination"
                type="text"
                className="form-control"
                placeholder="e.g. North Goa, India"
                value={form.destination}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="grp-start">Start Date</label>
              <input
                id="grp-start"
                name="startDate"
                type="date"
                className="form-control"
                value={form.startDate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="grp-end">End Date</label>
              <input
                id="grp-end"
                name="endDate"
                type="date"
                className="form-control"
                value={form.endDate}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="grp-budget">Target Group Budget (₹)</label>
              <input
                id="grp-budget"
                name="targetBudget"
                type="number"
                min="1"
                step="0.01"
                className="form-control"
                placeholder="25000"
                value={form.targetBudget}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="grp-status">Initial Status</label>
              <select
                id="grp-status"
                name="status"
                className="form-control"
                value={form.status}
                onChange={handleChange}
              >
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="grp-desc">Description (Optional)</label>
            <textarea
              id="grp-desc"
              name="description"
              rows={3}
              className="form-control"
              placeholder="Shared itinerary notes or expense scope..."
              value={form.description}
              onChange={handleChange}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 6 }}>
            <Link to="/groups" className="btn btn-outline">Cancel</Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Users size={16} />
              {submitting ? 'Creating Group...' : 'Create Trip Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

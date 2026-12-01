import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/formatters';

export default function ProfilePage() {
  const { user, updateUserState, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [defaultSettlementPreference, setDefaultSettlementPreference] = useState(
    user?.defaultSettlementPreference || 'proportional'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const { data } = await api.put('/auth/profile', {
        name,
        defaultSettlementPreference,
      });
      updateUserState(data.user);
      setSuccessMsg('Profile settings saved.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="stack-lg" style={{ maxWidth: 680 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile & Settings</h1>
          <p className="page-subtitle">Manage your account preferences and simulated wallet defaults.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: 'var(--accent-primary)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            {user?.avatarInitials || 'U'}
          </div>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>{user?.name}</h2>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>{user?.email}</p>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Member since {formatDate(user?.createdAt)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="stack-md">
          <div className="form-group">
            <label className="form-label" htmlFor="prof-name">Full Name</label>
            <input
              id="prof-name"
              type="text"
              className="form-control"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="prof-email">Email Address</label>
            <input
              id="prof-email"
              type="email"
              className="form-control"
              value={user?.email || ''}
              disabled
            />
            <span className="form-hint">Your email is used by friends to invite you to trip groups.</span>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="prof-settlement">Preferred Trip Settlement Policy</label>
            <select
              id="prof-settlement"
              className="form-control"
              value={defaultSettlementPreference}
              onChange={(e) => setDefaultSettlementPreference(e.target.value)}
            >
              <option value="proportional">Proportional (Unspent contribution balance)</option>
              <option value="equal">Equal Split among contributors</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, paddingTop: 6 }}>
            <button type="button" className="btn btn-danger" onClick={handleLogout}>
              <LogOut size={16} /> Log Out
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} /> {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>

      <div className="card-muted" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <ShieldCheck size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0, marginTop: 2 }} />
        <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Simulated Fintech Environment</strong>
          <p style={{ marginTop: 4 }}>
            Fundly is an academic and portfolio MERN prototype. No UPI, bank accounts, payment gateways, or real money transfers are connected. All INR amounts, deposits, spending approvals, refunds, and charity allocations under ₹50 are simulated in MongoDB.
          </p>
        </div>
      </div>
    </div>
  );
}

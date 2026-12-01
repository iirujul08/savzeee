import { useEffect, useState } from 'react';
import { ReceiptText } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { formatDateTime, formatINR, TRANSACTION_TYPE_LABELS } from '../utils/formatters';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';

const TYPES = [
  { value: '', label: 'All Types' },
  { value: 'personal_contribution', label: 'Personal Contribution' },
  { value: 'group_contribution', label: 'Group Contribution' },
  { value: 'group_spending', label: 'Group Spending' },
  { value: 'refund', label: 'Refund' },
  { value: 'charity_allocation', label: 'Charity Allocation' },
];

const STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'completed', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Rejected' },
];

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadTransactions() {
      setLoading(true);
      try {
        const params = {};
        if (typeFilter) params.type = typeFilter;
        if (statusFilter) params.status = statusFilter;
        const { data } = await api.get('/transactions', { params });
        setTransactions(data.transactions || []);
        setError('');
      } catch (err) {
        setError(getErrorMessage(err, 'Unable to load transaction history.'));
      } finally {
        setLoading(false);
      }
    }
    loadTransactions();
  }, [typeFilter, statusFilter]);

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1 className="page-title">Simulated Transaction History</h1>
          <p className="page-subtitle">
            Complete audit ledger of personal deposits, group contributions, approved spends, refunds, and charity allocations.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ padding: 16 }}>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="tx-type">Filter by Type</label>
            <select
              id="tx-type"
              className="form-control"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="tx-status">Filter by Status</label>
            <select
              id="tx-status"
              className="form-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading transactions..." />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No matching transactions"
          description="Try clearing the filters or perform a simulated deposit or group activity."
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Goal / Group</th>
                  <th>Person Involved</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                        {TRANSACTION_TYPE_LABELS[tx.type] || tx.type}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Simulated
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>
                        {tx.group?.name || tx.goal?.name || '—'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {tx.description}
                      </div>
                    </td>
                    <td style={{ fontSize: 13.5 }}>{tx.user?.name || '—'}</td>
                    <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      {formatDateTime(tx.createdAt)}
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
        </div>
      )}
    </div>
  );
}

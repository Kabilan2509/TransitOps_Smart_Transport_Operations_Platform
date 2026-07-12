'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useAuth, useApi } from '@/frontend/contexts/AuthContext';
import { Wrench, Plus, Search, X, CheckCircle, AlertCircle, Check } from 'lucide-react';

const STATUS_BADGE = { Open: 'badge-warning', 'In Progress': 'badge-info', Closed: 'badge-success' };

function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className="toast-container">
      <div className={`toast toast-${toast.type}`}>
        {toast.type === 'success' ? <CheckCircle size={18} style={{ color: 'var(--accent-success)' }} /> : <AlertCircle size={18} style={{ color: 'var(--accent-danger)' }} />}
        <span className="toast-message">{toast.message}</span>
        <button className="toast-close" onClick={onClose}><X size={14} /></button>
      </div>
    </div>
  );
}

export default function MaintenancePage() {
  return <AppShell><MaintenanceContent /></AppShell>;
}

function MaintenanceContent() {
  const { user } = useAuth();
  const { apiFetch } = useApi();
  const [records, setRecords] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [toast, setToast] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [closeRecord, setCloseRecord] = useState(null);
  const [form, setForm] = useState({ vehicle_id: '', type: '', description: '', cost: '' });

  const showToast = (type, message) => { setToast({ type, message }); setTimeout(() => setToast(null), 3000); };

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.set('status', filterStatus);
      if (search) params.set('search', search);
      const [mRes, vRes] = await Promise.all([
        apiFetch(`/api/maintenance?${params}`),
        apiFetch('/api/vehicles'),
      ]);
      const mData = await mRes.json();
      const vData = await vRes.json();
      setRecords(mData.maintenance || mData.data || []);
      setVehicles((vData.vehicles || vData.data || []).filter(v => v.status !== 'Retired'));
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [apiFetch, filterStatus, search]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          vehicle_id: parseInt(form.vehicle_id),
          type: form.type,
          description: form.description,
          cost: parseFloat(form.cost) || 0,
        }),
      });
      if (res.ok) {
        showToast('success', 'Maintenance record created — vehicle set to "In Shop"');
        setShowCreate(false);
        fetchData();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Failed');
      }
    } catch (e) { showToast('error', e.message); }
  };

  const handleClose = async () => {
    try {
      const res = await apiFetch(`/api/maintenance/${closeRecord.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Closed' }),
      });
      if (res.ok) {
        showToast('success', 'Maintenance closed — vehicle restored to "Available"');
        setCloseRecord(null);
        fetchData();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Failed');
      }
    } catch (e) { showToast('error', e.message); }
  };

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Maintenance Logs</h1>
          <p className="page-subtitle">Track vehicle maintenance and repairs</p>
        </div>
        {user?.role === 'fleet_manager' && (
          <button className="btn btn-primary" onClick={() => { setForm({ vehicle_id: '', type: '', description: '', cost: '' }); setShowCreate(true); }}>
            <Plus size={18} /> New Maintenance
          </button>
        )}
      </div>

      <div className="table-container">
        <div className="table-toolbar">
          <div className="table-toolbar-left">
            <div className="search-input">
              <Search className="search-icon" size={16} />
              <input placeholder="Search maintenance..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>
        {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th><th>Vehicle</th><th>Type</th><th>Description</th><th>Cost (₹)</th><th>Status</th><th>Created</th><th>Closed</th>
                  {user?.role === 'fleet_manager' && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {records.map(r => (
                  <tr key={r.id}>
                    <td>#{r.id}</td>
                    <td style={{ fontWeight: 500 }}>{r.vehicle_reg || r.registration_number || `Vehicle #${r.vehicle_id}`}</td>
                    <td><span className="badge badge-purple">{r.type}</span></td>
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.description || '—'}</td>
                    <td>₹{(r.cost || 0).toLocaleString('en-IN')}</td>
                    <td><span className={`badge badge-dot ${STATUS_BADGE[r.status]}`}>{r.status}</span></td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{r.created_at ? new Date(r.created_at).toLocaleDateString() : '—'}</td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{r.closed_at ? new Date(r.closed_at).toLocaleDateString() : '—'}</td>
                    {user?.role === 'fleet_manager' && (
                      <td>
                        {(r.status === 'Open' || r.status === 'In Progress') && (
                          <button className="btn btn-success btn-sm" onClick={() => setCloseRecord(r)}><Check size={13} /> Close</button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {records.length === 0 && (
                  <tr><td colSpan={9} className="empty-state" style={{ padding: 40 }}>
                    <Wrench size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
                    <p className="empty-state-title">No maintenance records</p>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><h3 className="modal-title">New Maintenance Record</h3><button className="modal-close" onClick={() => setShowCreate(false)}><X size={20} /></button></div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Vehicle *</label>
                  <select className="form-select" required value={form.vehicle_id} onChange={e => setForm({ ...form, vehicle_id: e.target.value })}>
                    <option value="">Select vehicle</option>
                    {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number} - {v.name_model}</option>)}
                  </select>
                  <p className="form-hint">Vehicle will be automatically set to "In Shop"</p>
                </div>
                <div className="form-group">
                  <label className="form-label">Maintenance Type *</label>
                  <input className="form-input" required value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} placeholder="e.g. Oil Change, Tire Replacement" />
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="form-textarea" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe the maintenance work..." />
                </div>
                <div className="form-group">
                  <label className="form-label">Cost (₹)</label>
                  <input className="form-input" type="number" min="0" value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Record</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {closeRecord && (
        <div className="modal-overlay" onClick={() => setCloseRecord(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header"><h3 className="modal-title">Close Maintenance</h3><button className="modal-close" onClick={() => setCloseRecord(null)}><X size={20} /></button></div>
            <div className="modal-body">
              <p className="confirm-text">Close maintenance record <span className="confirm-highlight">#{closeRecord.id}</span> ({closeRecord.type})?</p>
              <p style={{ marginTop: 12, fontSize: 13, color: 'var(--accent-success)' }}>✓ Vehicle will be restored to "Available"</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setCloseRecord(null)}>Cancel</button>
              <button className="btn btn-success" onClick={handleClose}><Check size={16} /> Close Maintenance</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

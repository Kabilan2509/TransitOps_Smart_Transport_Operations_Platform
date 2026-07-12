'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useAuth, useApi } from '@/frontend/contexts/AuthContext';
import { Users, Plus, Pencil, Trash2, Search, X, CheckCircle, AlertCircle, ShieldAlert, MailWarning } from 'lucide-react';

const STATUSES = ['Available', 'On Trip', 'Off Duty', 'Suspended'];
const CATEGORIES = ['A', 'B', 'C', 'D', 'E', 'CE', 'DE'];
const STATUS_BADGE = { Available: 'badge-success', 'On Trip': 'badge-info', 'Off Duty': 'badge-default', Suspended: 'badge-danger' };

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

function getExpiryInfo(dateStr) {
  const expiry = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Expired', cls: 'badge-danger' };
  if (diffDays <= 30) return { label: `${diffDays}d left`, cls: 'badge-warning' };
  return { label: expiry.toLocaleDateString(), cls: '' };
}

function SafetyScore({ score }) {
  const color = score >= 90 ? 'green' : score >= 70 ? 'amber' : 'red';
  const bg = score >= 90 ? 'var(--accent-success)' : score >= 70 ? 'var(--accent-warning)' : 'var(--accent-danger)';
  return (
    <div className="safety-score">
      <span style={{ fontWeight: 600, minWidth: 32 }}>{score}</span>
      <div className="safety-score-bar">
        <div className="safety-score-fill" style={{ width: `${score}%`, background: bg }}></div>
      </div>
    </div>
  );
}

export default function DriversPage() {
  return <AppShell><DriversContent /></AppShell>;
}

function DriversContent() {
  const { user } = useAuth();
  const { apiFetch } = useApi();
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({ name: '', license_number: '', license_category: 'C', license_expiry: '', contact_number: '', safety_score: '100', status: 'Available' });
  const [expiringDrivers, setExpiringDrivers] = useState([]);
  const [reminderLog, setReminderLog] = useState([]);
  const [sendingReminders, setSendingReminders] = useState(false);

  const showToast = (type, message) => { setToast({ type, message }); setTimeout(() => setToast(null), 3000); };

  const fetchDrivers = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterStatus) params.set('status', filterStatus);
      if (filterCategory) params.set('license_category', filterCategory);
      const res = await apiFetch(`/api/drivers?${params}`);
      const data = await res.json();
      setDrivers(data.drivers || data.data || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [apiFetch, search, filterStatus, filterCategory]);

  useEffect(() => { fetchDrivers(); }, [fetchDrivers]);

  const fetchReminderData = useCallback(async () => {
    try {
      const res = await apiFetch('/api/license-reminders');
      const data = await res.json();
      setExpiringDrivers(data.expiringDrivers || []);
      setReminderLog(data.reminders || []);
    } catch (e) { console.error(e); }
  }, [apiFetch]);

  useEffect(() => { fetchReminderData(); }, [fetchReminderData]);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', license_number: '', license_category: 'C', license_expiry: '', contact_number: '', safety_score: '100', status: 'Available' });
    setShowModal(true);
  };

  const openEdit = (d) => {
    setEditing(d);
    setForm({ name: d.name, license_number: d.license_number, license_category: d.license_category, license_expiry: d.license_expiry, contact_number: d.contact_number, safety_score: String(d.safety_score), status: d.status });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const body = { ...form, safety_score: parseFloat(form.safety_score) };
      const res = editing
        ? await apiFetch(`/api/drivers/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : await apiFetch('/api/drivers', { method: 'POST', body: JSON.stringify(body) });
      if (res.ok) {
        showToast('success', editing ? 'Driver updated' : 'Driver added');
        setShowModal(false);
        fetchDrivers();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Operation failed');
      }
    } catch (e) { showToast('error', e.message); }
  };

  const handleDelete = async () => {
    try {
      const res = await apiFetch(`/api/drivers/${deleteId}`, { method: 'DELETE' });
      if (res.ok) { showToast('success', 'Driver deleted'); setDeleteId(null); fetchDrivers(); }
      else { const err = await res.json(); showToast('error', err.error || 'Delete failed'); }
    } catch (e) { showToast('error', e.message); }
  };

  const handleSendReminders = async () => {
    setSendingReminders(true);
    try {
      const res = await apiFetch('/api/license-reminders', { method: 'POST', body: JSON.stringify({}) });
      const data = await res.json();
      if (res.ok) {
        showToast('success', data.message || 'Reminders sent');
        fetchReminderData();
      } else {
        showToast('error', data.error || 'Reminder send failed');
      }
    } catch (e) {
      showToast('error', e.message);
    }
    setSendingReminders(false);
  };

  const isManager = user?.role === 'fleet_manager' || user?.role === 'safety_officer';

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Driver Management</h1>
          <p className="page-subtitle">Track driver profiles and compliance</p>
        </div>
        <div className="page-actions">
          {(user?.role === 'fleet_manager' || user?.role === 'safety_officer') && (
            <button className="btn btn-secondary" onClick={handleSendReminders} disabled={sendingReminders || expiringDrivers.length === 0}>
              <MailWarning size={18} /> {sendingReminders ? 'Sending...' : 'Send Reminders'}
            </button>
          )}
          {isManager && <button className="btn btn-primary" onClick={openAdd}><Plus size={18} /> Add Driver</button>}
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Expiring License Watchlist</h3>
              <p className="filter-panel-text">Drivers needing renewal follow-up within 30 days.</p>
            </div>
          </div>
          <div className="action-list">
            {expiringDrivers.map((driver) => (
              <div className="action-card" key={driver.id}>
                <div className="action-card-head">
                  <div className="action-card-title">
                    <ShieldAlert size={16} />
                    <span>{driver.name}</span>
                  </div>
                  <span className={`badge ${driver.days_until_expiry < 0 ? 'badge-danger' : 'badge-warning'}`}>
                    {driver.days_until_expiry < 0 ? 'Expired' : `${driver.days_until_expiry}d left`}
                  </span>
                </div>
                <p className="action-card-text">License #{driver.license_number} expires on {driver.license_expiry}</p>
              </div>
            ))}
            {expiringDrivers.length === 0 && (
              <div className="rule-item">
                <CheckCircle size={16} />
                <span>No license expiries in the next 30 days.</span>
              </div>
            )}
          </div>
        </div>

        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Reminder Activity</h3>
              <p className="filter-panel-text">Latest email reminders generated for compliance follow-up.</p>
            </div>
          </div>
          <div className="action-list">
            {reminderLog.slice(0, 5).map((reminder) => (
              <div className="action-card" key={reminder.id}>
                <div className="action-card-head">
                  <div className="action-card-title">
                    <MailWarning size={16} />
                    <span>{reminder.driver_name}</span>
                  </div>
                  <span className="badge badge-info">{reminder.status}</span>
                </div>
                <p className="action-card-text">{reminder.subject}</p>
                <div className="action-card-items">
                  <span className="action-card-item">{reminder.recipient_email}</span>
                  <span className="action-card-item">{new Date(reminder.sent_at).toLocaleString()}</span>
                </div>
              </div>
            ))}
            {reminderLog.length === 0 && (
              <div className="rule-item">
                <MailWarning size={16} />
                <span>No reminders have been sent yet.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="table-container">
        <div className="table-toolbar">
          <div className="table-toolbar-left">
            <div className="search-input">
              <Search className="search-icon" size={16} />
              <input placeholder="Search drivers..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="">All Statuses</option>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="filter-select" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
              <option value="">All Categories</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th><th>License #</th><th>Category</th><th>License Expiry</th><th>Contact</th><th>Safety Score</th><th>Status</th>
                  {isManager && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {drivers.map(d => {
                  const expiry = getExpiryInfo(d.license_expiry);
                  return (
                    <tr key={d.id}>
                      <td style={{ fontWeight: 600 }}>{d.name}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{d.license_number}</td>
                      <td><span className="badge badge-purple">{d.license_category}</span></td>
                      <td>
                        {expiry.cls ? (
                          <span className={`badge ${expiry.cls}`}>{expiry.label}</span>
                        ) : (
                          <span>{expiry.label}</span>
                        )}
                      </td>
                      <td>{d.contact_number}</td>
                      <td><SafetyScore score={d.safety_score} /></td>
                      <td><span className={`badge badge-dot ${STATUS_BADGE[d.status]}`}>{d.status}</span></td>
                      {isManager && (
                        <td>
                          <div className="table-actions">
                            <button className="btn btn-ghost btn-icon" onClick={() => openEdit(d)}><Pencil size={15} /></button>
                            <button className="btn btn-ghost btn-icon" style={{ color: 'var(--accent-danger)' }} onClick={() => setDeleteId(d.id)}><Trash2 size={15} /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {drivers.length === 0 && (
                  <tr><td colSpan={8} className="empty-state" style={{ padding: 40 }}>
                    <Users size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
                    <p className="empty-state-title">No drivers found</p>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{editing ? 'Edit Driver' : 'Add Driver'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input className="form-input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">License Number *</label>
                    <input className="form-input" required value={form.license_number} onChange={e => setForm({ ...form, license_number: e.target.value })} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">License Category *</label>
                    <select className="form-select" value={form.license_category} onChange={e => setForm({ ...form, license_category: e.target.value })}>
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">License Expiry *</label>
                    <input className="form-input" type="date" required value={form.license_expiry} onChange={e => setForm({ ...form, license_expiry: e.target.value })} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Contact Number *</label>
                    <input className="form-input" required value={form.contact_number} onChange={e => setForm({ ...form, contact_number: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Safety Score (0-100)</label>
                    <input className="form-input" type="number" min="0" max="100" value={form.safety_score} onChange={e => setForm({ ...form, safety_score: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select className="form-select" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                    {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} Driver</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header"><h3 className="modal-title">Delete Driver</h3><button className="modal-close" onClick={() => setDeleteId(null)}><X size={20} /></button></div>
            <div className="modal-body"><p className="confirm-text">Are you sure you want to delete this driver?</p></div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

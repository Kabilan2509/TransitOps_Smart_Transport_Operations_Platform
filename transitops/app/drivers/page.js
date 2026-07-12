'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/app/components/AppShell';
import { useAuth, useApi } from '@/app/contexts/AuthContext';
import Modal from '@/app/components/Modal';
import DataTable from '@/app/components/DataTable';
import StatusBadge from '@/app/components/StatusBadge';
import Toast from '@/app/components/Toast';
import { Users, Plus, Pencil, Trash2 } from 'lucide-react';

const STATUSES = ['Available', 'On Trip', 'Off Duty', 'Suspended'];
const CATEGORIES = ['A', 'B', 'C', 'D', 'E', 'CE', 'DE'];

function getExpiryInfo(dateStr) {
  const expiry = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Expired', cls: 'badge-danger' };
  if (diffDays <= 30) return { label: `Expiring: ${diffDays}d left`, cls: 'badge-warning' };
  return { label: expiry.toLocaleDateString(), cls: 'badge-default' };
}

function SafetyScore({ score }) {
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
  const [toast, setToast] = useState(null);

  // Search and server-side filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  // Form state
  const [form, setForm] = useState({ 
    name: '', 
    license_number: '', 
    license_category: 'C', 
    license_expiry: '', 
    contact_number: '', 
    safety_score: '100', 
    status: 'Available' 
  });

  const showToast = (type, message) => { 
    setToast({ type, message }); 
    setTimeout(() => setToast(null), 3000); 
  };

  const fetchDrivers = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterStatus) params.set('status', filterStatus);
      if (filterCategory) params.set('license_category', filterCategory);
      
      const res = await apiFetch(`/api/drivers?${params}`);
      const data = await res.json();
      setDrivers(data.drivers || []);
    } catch (e) { 
      console.error(e); 
    }
    setLoading(false);
  }, [apiFetch, search, filterStatus, filterCategory]);

  useEffect(() => { 
    fetchDrivers(); 
  }, [fetchDrivers]);

  const openAdd = () => {
    setEditing(null);
    setForm({ 
      name: '', 
      license_number: '', 
      license_category: 'C', 
      license_expiry: '', 
      contact_number: '', 
      safety_score: '100', 
      status: 'Available' 
    });
    setShowModal(true);
  };

  const openEdit = (d) => {
    setEditing(d);
    setForm({ 
      name: d.name, 
      license_number: d.license_number, 
      license_category: d.license_category, 
      license_expiry: d.license_expiry, 
      contact_number: d.contact_number, 
      safety_score: String(d.safety_score), 
      status: d.status 
    });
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
        showToast('success', editing ? 'Driver updated successfully' : 'Driver added successfully');
        setShowModal(false);
        fetchDrivers();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Operation failed');
      }
    } catch (e) { 
      showToast('error', e.message); 
    }
  };

  const handleDelete = async () => {
    try {
      const res = await apiFetch(`/api/drivers/${deleteId}`, { method: 'DELETE' });
      if (res.ok) { 
        showToast('success', 'Driver deleted'); 
        setDeleteId(null); 
        fetchDrivers(); 
      } else { 
        const err = await res.json(); 
        showToast('error', err.error || 'Delete failed'); 
      }
    } catch (e) { 
      showToast('error', e.message); 
    }
  };

  const isManager = user?.role === 'fleet_manager' || user?.role === 'safety_officer';

  const headers = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'license_number', label: 'License #', sortable: true },
    { key: 'license_category', label: 'Category', sortable: true },
    { key: 'license_expiry', label: 'License Expiry', sortable: true },
    { key: 'contact_number', label: 'Contact', sortable: true },
    { key: 'safety_score', label: 'Safety Score', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    ...(isManager ? [{ key: 'actions', label: 'Actions', sortable: false }] : [])
  ];

  const renderRow = (d) => {
    const expiry = getExpiryInfo(d.license_expiry);
    return (
      <tr key={d.id}>
        <td style={{ fontWeight: 600 }}>{d.name}</td>
        <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{d.license_number}</td>
        <td><span className="badge badge-purple">{d.license_category}</span></td>
        <td>
          <span className={`badge ${expiry.cls}`}>{expiry.label}</span>
        </td>
        <td>{d.contact_number}</td>
        <td><SafetyScore score={d.safety_score} /></td>
        <td><StatusBadge status={d.status} /></td>
        {isManager && (
          <td>
            <div className="table-actions">
              <button className="btn btn-ghost btn-icon" onClick={() => openEdit(d)} aria-label="Edit driver">
                <Pencil size={15} />
              </button>
              <button className="btn btn-ghost btn-icon" style={{ color: 'var(--accent-danger)' }} onClick={() => setDeleteId(d.id)} aria-label="Delete driver">
                <Trash2 size={15} />
              </button>
            </div>
          </td>
        )}
      </tr>
    );
  };

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Driver Management</h1>
          <p className="page-subtitle">Track driver records, profiles, and compliance safety scores</p>
        </div>
        {isManager && (
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={18} /> Add Driver
          </button>
        )}
      </div>

      {/* Filter Row */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <input 
          className="form-input" 
          style={{ maxWidth: 220 }}
          placeholder="Search name/license..." 
          value={search} 
          onChange={e => setSearch(e.target.value)} 
        />
        <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="filter-select" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
          <option value="">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="loading-spinner"><div className="spinner"></div></div>
      ) : (
        <DataTable
          headers={headers}
          data={drivers}
          renderRow={renderRow}
          itemsPerPage={10}
          emptyState={
            <div className="empty-state" style={{ padding: 40 }}>
              <Users size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
              <p className="empty-state-title">No drivers found</p>
              <p className="empty-state-text">Add a new driver or adjust filters</p>
            </div>
          }
        />
      )}

      {/* Save Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Driver' : 'Add Driver'} maxWidth={600}>
        <form onSubmit={handleSave}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input className="form-input" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Alex Smith" />
            </div>
            <div className="form-group">
              <label className="form-label">License Number *</label>
              <input className="form-input" required value={form.license_number} onChange={e => setForm({ ...form, license_number: e.target.value })} placeholder="e.g. DL-2026-000123" />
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
              <input className="form-input" required value={form.contact_number} onChange={e => setForm({ ...form, contact_number: e.target.value })} placeholder="e.g. 9876543210" />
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
          <div className="modal-footer" style={{ marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} Driver</button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Driver" maxWidth={400}>
        <p className="confirm-text">Are you sure you want to delete this driver profile? This action cannot be undone.</p>
        <div className="modal-footer" style={{ marginTop: 20 }}>
          <button className="btn btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
          <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
        </div>
      </Modal>
    </div>
  );
}

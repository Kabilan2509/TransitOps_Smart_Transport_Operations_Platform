'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/app/components/AppShell';
import { useAuth, useApi } from '@/app/contexts/AuthContext';
import Modal from '@/app/components/Modal';
import DataTable from '@/app/components/DataTable';
import StatusBadge from '@/app/components/StatusBadge';
import Toast from '@/app/components/Toast';
import { Wrench, Plus, Check } from 'lucide-react';

export default function MaintenancePage() {
  return <AppShell><MaintenanceContent /></AppShell>;
}

function MaintenanceContent() {
  const { user } = useAuth();
  const { apiFetch } = useApi();

  const [records, setRecords] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Search and server filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Modals state
  const [showCreate, setShowCreate] = useState(false);
  const [closeRecord, setCloseRecord] = useState(null);

  // Form state
  const [form, setForm] = useState({ 
    vehicle_id: '', 
    type: '', 
    description: '', 
    cost: '' 
  });

  const showToast = (type, message) => { 
    setToast({ type, message }); 
    setTimeout(() => setToast(null), 3000); 
  };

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

      setRecords(mData.maintenance || []);
      // Exclude retired vehicles from maintenance creation selection
      setVehicles((vData.vehicles || []).filter(v => v.status !== 'Retired'));
    } catch (e) { 
      console.error(e); 
    }
    setLoading(false);
  }, [apiFetch, filterStatus, search]);

  useEffect(() => { 
    fetchData(); 
  }, [fetchData]);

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
        showToast('success', 'Maintenance log created — Vehicle status set to "In Shop"');
        setShowCreate(false);
        fetchData();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Failed to create record');
      }
    } catch (e) { 
      showToast('error', e.message); 
    }
  };

  const handleClose = async () => {
    try {
      const res = await apiFetch(`/api/maintenance/${closeRecord.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Closed' }),
      });
      if (res.ok) {
        showToast('success', 'Maintenance closed — Vehicle status restored to "Available"');
        setCloseRecord(null);
        fetchData();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Failed to close record');
      }
    } catch (e) { 
      showToast('error', e.message); 
    }
  };

  const isManager = user?.role === 'fleet_manager';

  const headers = [
    { key: 'id', label: 'ID', sortable: true },
    { key: 'vehicle_reg', label: 'Vehicle', sortable: true },
    { key: 'type', label: 'Type', sortable: true },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'cost', label: 'Cost (₹)', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    { key: 'created_at', label: 'Created', sortable: true },
    { key: 'closed_at', label: 'Closed', sortable: true },
    ...(isManager ? [{ key: 'actions', label: 'Actions', sortable: false }] : [])
  ];

  const renderRow = (r) => (
    <tr key={r.id}>
      <td>#{r.id}</td>
      <td style={{ fontWeight: 500 }}>{r.vehicle_reg || `Vehicle #${r.vehicle_id}`}</td>
      <td><span className="badge badge-purple">{r.type}</span></td>
      <td style={{ maxWidth: 200, overflow: 'hidden', textOverlap: 'ellipsis', whiteSpace: 'nowrap' }}>
        {r.description || '—'}
      </td>
      <td>₹{(r.cost || 0).toLocaleString('en-IN')}</td>
      <td><StatusBadge status={r.status} /></td>
      <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
        {r.created_at ? new Date(r.created_at).toLocaleDateString() : '—'}
      </td>
      <td style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
        {r.closed_at ? new Date(r.closed_at).toLocaleDateString() : '—'}
      </td>
      {isManager && (
        <td>
          {(r.status === 'Open' || r.status === 'In Progress') ? (
            <button className="btn btn-success btn-sm" onClick={() => setCloseRecord(r)}>
              <Check size={13} /> Close
            </button>
          ) : (
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>None</span>
          )}
        </td>
      )}
    </tr>
  );

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Maintenance Logs</h1>
          <p className="page-subtitle">Track repairs, maintenance, and vehicle shop statuses</p>
        </div>
        {isManager && (
          <button className="btn btn-primary" onClick={() => { setForm({ vehicle_id: '', type: '', description: '', cost: '' }); setShowCreate(true); }}>
            <Plus size={18} /> New Maintenance
          </button>
        )}
      </div>

      {/* Filter Row */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <input 
          className="form-input" 
          style={{ maxWidth: 220 }}
          placeholder="Search registration/type..." 
          value={search} 
          onChange={e => setSearch(e.target.value)} 
        />
        <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="Open">Open</option>
          <option value="In Progress">In Progress</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      {loading ? (
        <div className="loading-spinner"><div className="spinner"></div></div>
      ) : (
        <DataTable
          headers={headers}
          data={records}
          renderRow={renderRow}
          itemsPerPage={10}
          emptyState={
            <div className="empty-state" style={{ padding: 40 }}>
              <Wrench size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
              <p className="empty-state-title">No maintenance logs</p>
              <p className="empty-state-text">Add repairs or filter log entries</p>
            </div>
          }
        />
      )}

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="New Maintenance Record" maxWidth={500}>
        <form onSubmit={handleCreate}>
          <div className="form-group">
            <label className="form-label">Vehicle *</label>
            <select className="form-select" required value={form.vehicle_id} onChange={e => setForm({ ...form, vehicle_id: e.target.value })}>
              <option value="">Select vehicle</option>
              {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number} - {v.name_model}</option>)}
            </select>
            <p className="form-hint" style={{ color: 'var(--accent-info)' }}>⚡ Vehicle status will be automatically changed to "In Shop".</p>
          </div>
          <div className="form-group">
            <label className="form-label">Maintenance Type *</label>
            <input className="form-input" required value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} placeholder="e.g. Oil Change, Tire Replacement" />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Describe details of repairs..." />
          </div>
          <div className="form-group">
            <label className="form-label">Total Cost (₹)</label>
            <input className="form-input" type="number" min="0" value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} placeholder="0" />
          </div>
          <div className="modal-footer" style={{ marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Create Record</button>
          </div>
        </form>
      </Modal>

      {/* Close Modal */}
      <Modal isOpen={!!closeRecord} onClose={() => setCloseRecord(null)} title="Close Maintenance" maxWidth={420}>
        {closeRecord && (
          <div>
            <p className="confirm-text">Close maintenance record <span className="confirm-highlight">#{closeRecord.id}</span> ({closeRecord.type})?</p>
            <p style={{ marginTop: 12, fontSize: 13, color: 'var(--accent-success)' }}>✓ Vehicle status will be restored to "Available".</p>
            <div className="modal-footer" style={{ marginTop: 20 }}>
              <button className="btn btn-secondary" onClick={() => setCloseRecord(null)}>Cancel</button>
              <button className="btn btn-success" onClick={handleClose}>Confirm Close</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

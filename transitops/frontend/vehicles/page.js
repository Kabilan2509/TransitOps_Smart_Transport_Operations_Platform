'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useAuth, useApi } from '@/frontend/contexts/AuthContext';
import { Truck, Plus, Pencil, Trash2, Search, X, CheckCircle, AlertCircle, FileText, ExternalLink } from 'lucide-react';

const TYPES = ['Truck', 'Van', 'SUV', 'Bus', 'Pickup', 'Sedan'];
const STATUSES = ['Available', 'On Trip', 'In Shop', 'Retired'];
const STATUS_BADGE = { Available: 'badge-success', 'On Trip': 'badge-info', 'In Shop': 'badge-warning', Retired: 'badge-danger' };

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

export default function VehiclesPage() {
  return <AppShell><VehiclesContent /></AppShell>;
}

function VehiclesContent() {
  const { user } = useAuth();
  const { apiFetch } = useApi();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterRegion, setFilterRegion] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({ registration_number: '', name_model: '', type: 'Truck', max_load_capacity: '', odometer: '0', acquisition_cost: '', status: 'Available', region: '' });
  const [documentVehicle, setDocumentVehicle] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentForm, setDocumentForm] = useState({ document_name: '', document_type: 'Insurance', expiry_date: '', reference_url: '', notes: '' });

  const showToast = (type, message) => { setToast({ type, message }); setTimeout(() => setToast(null), 3000); };

  const fetchVehicles = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterType) params.set('type', filterType);
      if (filterStatus) params.set('status', filterStatus);
      if (filterRegion) params.set('region', filterRegion);
      const res = await apiFetch(`/api/vehicles?${params}`);
      const data = await res.json();
      setVehicles(data.vehicles || data.data || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [apiFetch, search, filterType, filterStatus, filterRegion]);

  useEffect(() => { fetchVehicles(); }, [fetchVehicles]);

  const openAdd = () => {
    setEditing(null);
    setForm({ registration_number: '', name_model: '', type: 'Truck', max_load_capacity: '', odometer: '0', acquisition_cost: '', status: 'Available', region: '' });
    setShowModal(true);
  };

  const openEdit = (v) => {
    setEditing(v);
    setForm({ registration_number: v.registration_number, name_model: v.name_model, type: v.type, max_load_capacity: String(v.max_load_capacity), odometer: String(v.odometer), acquisition_cost: String(v.acquisition_cost), status: v.status, region: v.region || '' });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const body = { ...form, max_load_capacity: parseFloat(form.max_load_capacity), odometer: parseFloat(form.odometer), acquisition_cost: parseFloat(form.acquisition_cost) };
      const res = editing
        ? await apiFetch(`/api/vehicles/${editing.id}`, { method: 'PUT', body: JSON.stringify(body) })
        : await apiFetch('/api/vehicles', { method: 'POST', body: JSON.stringify(body) });
      if (res.ok) {
        showToast('success', editing ? 'Vehicle updated successfully' : 'Vehicle added successfully');
        setShowModal(false);
        fetchVehicles();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Operation failed');
      }
    } catch (e) { showToast('error', e.message); }
  };

  const handleDelete = async () => {
    try {
      const res = await apiFetch(`/api/vehicles/${deleteId}`, { method: 'DELETE' });
      if (res.ok) { showToast('success', 'Vehicle deleted'); setDeleteId(null); fetchVehicles(); }
      else { const err = await res.json(); showToast('error', err.error || 'Delete failed'); }
    } catch (e) { showToast('error', e.message); }
  };

  const openDocuments = async (vehicle) => {
    setDocumentVehicle(vehicle);
    setDocumentLoading(true);
    setDocumentForm({ document_name: '', document_type: 'Insurance', expiry_date: '', reference_url: '', notes: '' });
    try {
      const res = await apiFetch(`/api/vehicles/${vehicle.id}/documents`);
      const data = await res.json();
      setDocuments(data.documents || []);
    } catch (e) {
      console.error(e);
      showToast('error', 'Failed to load vehicle documents');
    }
    setDocumentLoading(false);
  };

  const handleSaveDocument = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch(`/api/vehicles/${documentVehicle.id}/documents`, {
        method: 'POST',
        body: JSON.stringify(documentForm),
      });
      const data = await res.json();
      if (res.ok) {
        setDocuments((current) => [data.document, ...current]);
        setDocumentForm({ document_name: '', document_type: 'Insurance', expiry_date: '', reference_url: '', notes: '' });
        showToast('success', 'Document added');
      } else {
        showToast('error', data.error || 'Document add failed');
      }
    } catch (e) { showToast('error', e.message); }
  };

  const handleDeleteDocument = async (docId) => {
    try {
      const res = await apiFetch(`/api/vehicles/${documentVehicle.id}/documents/${docId}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setDocuments((current) => current.filter((doc) => doc.id !== docId));
        showToast('success', 'Document removed');
      } else {
        showToast('error', data.error || 'Delete failed');
      }
    } catch (e) { showToast('error', e.message); }
  };

  const regions = [...new Set(vehicles.map(v => v.region).filter(Boolean))];

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Vehicle Registry</h1>
          <p className="page-subtitle">Manage your fleet vehicles</p>
        </div>
        {user?.role === 'fleet_manager' && (
          <button className="btn btn-primary" onClick={openAdd}><Plus size={18} /> Add Vehicle</button>
        )}
      </div>

      <div className="table-container">
        <div className="table-toolbar">
          <div className="table-toolbar-left">
            <div className="search-input">
              <Search className="search-icon" size={16} />
              <input placeholder="Search vehicles..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="filter-select" value={filterType} onChange={e => setFilterType(e.target.value)}>
              <option value="">All Types</option>
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="">All Statuses</option>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="filter-select" value={filterRegion} onChange={e => setFilterRegion(e.target.value)}>
              <option value="">All Regions</option>
              {regions.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        </div>
        {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Registration #</th><th>Model</th><th>Type</th><th>Max Load (kg)</th><th>Odometer (km)</th><th>Cost (₹)</th><th>Region</th><th>Status</th>
                  {user?.role === 'fleet_manager' && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {vehicles.map(v => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{v.registration_number}</td>
                    <td>{v.name_model}</td>
                    <td><span className="badge badge-purple">{v.type}</span></td>
                    <td>{v.max_load_capacity?.toLocaleString()}</td>
                    <td>{v.odometer?.toLocaleString('en-IN')}</td>
                    <td>₹{v.acquisition_cost?.toLocaleString('en-IN')}</td>
                    <td>{v.region}</td>
                    <td><span className={`badge badge-dot ${STATUS_BADGE[v.status]}`}>{v.status}</span></td>
                    {user?.role === 'fleet_manager' && (
                      <td>
                        <div className="table-actions">
                          <button className="btn btn-ghost btn-icon" onClick={() => openDocuments(v)}><FileText size={15} /></button>
                          <button className="btn btn-ghost btn-icon" onClick={() => openEdit(v)}><Pencil size={15} /></button>
                          <button className="btn btn-ghost btn-icon" style={{ color: 'var(--accent-danger)' }} onClick={() => setDeleteId(v.id)}><Trash2 size={15} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {vehicles.length === 0 && (
                  <tr><td colSpan={9} className="empty-state" style={{ padding: 40 }}>
                    <Truck size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
                    <p className="empty-state-title">No vehicles found</p>
                    <p className="empty-state-text">Add your first vehicle to get started</p>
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
              <h3 className="modal-title">{editing ? 'Edit Vehicle' : 'Add Vehicle'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Registration Number *</label>
                    <input className="form-input" required value={form.registration_number} onChange={e => setForm({ ...form, registration_number: e.target.value })} placeholder="e.g. TN-01-AB-1234" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Vehicle Name/Model *</label>
                    <input className="form-input" required value={form.name_model} onChange={e => setForm({ ...form, name_model: e.target.value })} placeholder="e.g. Tata Ace Gold" />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Type *</label>
                    <select className="form-select" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                      {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Max Load Capacity (kg) *</label>
                    <input className="form-input" type="number" required min="0" value={form.max_load_capacity} onChange={e => setForm({ ...form, max_load_capacity: e.target.value })} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Odometer (km)</label>
                    <input className="form-input" type="number" min="0" value={form.odometer} onChange={e => setForm({ ...form, odometer: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Acquisition Cost (₹) *</label>
                    <input className="form-input" type="number" required min="0" value={form.acquisition_cost} onChange={e => setForm({ ...form, acquisition_cost: e.target.value })} />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-select" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Region</label>
                    <input className="form-input" value={form.region} onChange={e => setForm({ ...form, region: e.target.value })} placeholder="e.g. South, North, West" />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} Vehicle</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="modal-overlay" onClick={() => setDeleteId(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header"><h3 className="modal-title">Delete Vehicle</h3><button className="modal-close" onClick={() => setDeleteId(null)}><X size={20} /></button></div>
            <div className="modal-body"><p className="confirm-text">Are you sure you want to delete this vehicle? This action cannot be undone.</p></div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}

      {documentVehicle && (
        <div className="modal-overlay" onClick={() => setDocumentVehicle(null)}>
          <div className="modal-content modal-lg" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Vehicle Documents: {documentVehicle.registration_number}</h3>
              <button className="modal-close" onClick={() => setDocumentVehicle(null)}><X size={20} /></button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSaveDocument}>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Document Name *</label>
                    <input className="form-input" required value={documentForm.document_name} onChange={e => setDocumentForm({ ...documentForm, document_name: e.target.value })} placeholder="Insurance Certificate" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Document Type *</label>
                    <select className="form-select" value={documentForm.document_type} onChange={e => setDocumentForm({ ...documentForm, document_type: e.target.value })}>
                      {['Insurance', 'Fitness', 'Permit', 'Registration', 'PUC', 'Service', 'Other'].map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Expiry Date</label>
                    <input className="form-input" type="date" value={documentForm.expiry_date} onChange={e => setDocumentForm({ ...documentForm, expiry_date: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Reference URL</label>
                    <input className="form-input" value={documentForm.reference_url} onChange={e => setDocumentForm({ ...documentForm, reference_url: e.target.value })} placeholder="https://..." />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Notes</label>
                  <textarea className="form-textarea" rows={3} value={documentForm.notes} onChange={e => setDocumentForm({ ...documentForm, notes: e.target.value })} placeholder="Audit or compliance notes" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
                  <button type="submit" className="btn btn-primary"><Plus size={16} /> Add Document</button>
                </div>
              </form>

              {documentLoading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
                <div className="action-list">
                  {documents.map((doc) => (
                    <div className="action-card" key={doc.id}>
                      <div className="action-card-head">
                        <div className="action-card-title">
                          <FileText size={16} />
                          <span>{doc.document_name}</span>
                        </div>
                        <span className="badge badge-purple">{doc.document_type}</span>
                      </div>
                      <p className="action-card-text">
                        {doc.expiry_date ? `Expires on ${doc.expiry_date}` : 'No expiry date set'}
                      </p>
                      <div className="action-card-items">
                        {doc.reference_url && (
                          <a className="action-card-item" href={doc.reference_url} target="_blank" rel="noreferrer">
                            <ExternalLink size={12} /> Reference
                          </a>
                        )}
                        {doc.notes && <span className="action-card-item">{doc.notes}</span>}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--accent-danger)' }} onClick={() => handleDeleteDocument(doc.id)}>
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  {documents.length === 0 && (
                    <div className="rule-item">
                      <FileText size={16} />
                      <span>No vehicle documents added yet.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

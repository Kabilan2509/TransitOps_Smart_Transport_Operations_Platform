'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/app/components/AppShell';
import { useAuth, useApi } from '@/app/contexts/AuthContext';
import Modal from '@/app/components/Modal';
import DataTable from '@/app/components/DataTable';
import StatusBadge from '@/app/components/StatusBadge';
import Toast from '@/app/components/Toast';
import { Truck, Plus, Pencil, Trash2 } from 'lucide-react';

const TYPES = ['Truck', 'Van', 'SUV', 'Bus', 'Pickup', 'Sedan'];
const STATUSES = ['Available', 'On Trip', 'In Shop', 'Retired'];

export default function VehiclesPage() {
  return <AppShell><VehiclesContent /></AppShell>;
}

function VehiclesContent() {
  const { user } = useAuth();
  const { apiFetch } = useApi();
  
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  
  // Search and server-side filters
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterRegion, setFilterRegion] = useState('');

  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  
  // Form state
  const [form, setForm] = useState({ 
    registration_number: '', 
    name_model: '', 
    type: 'Truck', 
    max_load_capacity: '', 
    odometer: '0', 
    acquisition_cost: '', 
    status: 'Available', 
    region: '' 
  });

  const showToast = (type, message) => { 
    setToast({ type, message }); 
    setTimeout(() => setToast(null), 3000); 
  };

  const fetchVehicles = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterType) params.set('type', filterType);
      if (filterStatus) params.set('status', filterStatus);
      if (filterRegion) params.set('region', filterRegion);
      
      const res = await apiFetch(`/api/vehicles?${params}`);
      const data = await res.json();
      setVehicles(data.vehicles || []);
    } catch (e) { 
      console.error(e); 
    }
    setLoading(false);
  }, [apiFetch, search, filterType, filterStatus, filterRegion]);

  useEffect(() => { 
    fetchVehicles(); 
  }, [fetchVehicles]);

  const openAdd = () => {
    setEditing(null);
    setForm({ 
      registration_number: '', 
      name_model: '', 
      type: 'Truck', 
      max_load_capacity: '', 
      odometer: '0', 
      acquisition_cost: '', 
      status: 'Available', 
      region: '' 
    });
    setShowModal(true);
  };

  const openEdit = (v) => {
    setEditing(v);
    setForm({ 
      registration_number: v.registration_number, 
      name_model: v.name_model, 
      type: v.type, 
      max_load_capacity: String(v.max_load_capacity), 
      odometer: String(v.odometer), 
      acquisition_cost: String(v.acquisition_cost), 
      status: v.status, 
      region: v.region || '' 
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const body = { 
        ...form, 
        max_load_capacity: parseFloat(form.max_load_capacity), 
        odometer: parseFloat(form.odometer), 
        acquisition_cost: parseFloat(form.acquisition_cost) 
      };
      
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
    } catch (e) { 
      showToast('error', e.message); 
    }
  };

  const handleDelete = async () => {
    try {
      const res = await apiFetch(`/api/vehicles/${deleteId}`, { method: 'DELETE' });
      if (res.ok) { 
        showToast('success', 'Vehicle deleted'); 
        setDeleteId(null); 
        fetchVehicles(); 
      } else { 
        const err = await res.json(); 
        showToast('error', err.error || 'Delete failed'); 
      }
    } catch (e) { 
      showToast('error', e.message); 
    }
  };

  const regions = [...new Set(vehicles.map(v => v.region).filter(Boolean))];
  const isManager = user?.role === 'fleet_manager';

  const headers = [
    { key: 'registration_number', label: 'Registration #', sortable: true },
    { key: 'name_model', label: 'Model', sortable: true },
    { key: 'type', label: 'Type', sortable: true },
    { key: 'max_load_capacity', label: 'Max Load (kg)', sortable: true },
    { key: 'odometer', label: 'Odometer (km)', sortable: true },
    { key: 'acquisition_cost', label: 'Cost (₹)', sortable: true },
    { key: 'region', label: 'Region', sortable: true },
    { key: 'status', label: 'Status', sortable: true },
    ...(isManager ? [{ key: 'actions', label: 'Actions', sortable: false }] : [])
  ];

  const renderRow = (v) => (
    <tr key={v.id}>
      <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{v.registration_number}</td>
      <td>{v.name_model}</td>
      <td><span className="badge badge-purple">{v.type}</span></td>
      <td>{v.max_load_capacity?.toLocaleString()} kg</td>
      <td>{v.odometer?.toLocaleString('en-IN')} km</td>
      <td>₹{v.acquisition_cost?.toLocaleString('en-IN')}</td>
      <td>{v.region || '—'}</td>
      <td><StatusBadge status={v.status} /></td>
      {isManager && (
        <td>
          <div className="table-actions">
            <button className="btn btn-ghost btn-icon" onClick={() => openEdit(v)} aria-label="Edit vehicle">
              <Pencil size={15} />
            </button>
            <button className="btn btn-ghost btn-icon" style={{ color: 'var(--accent-danger)' }} onClick={() => setDeleteId(v.id)} aria-label="Delete vehicle">
              <Trash2 size={15} />
            </button>
          </div>
        </td>
      )}
    </tr>
  );

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Vehicle Registry</h1>
          <p className="page-subtitle">Manage your fleet vehicles and capacities</p>
        </div>
        {isManager && (
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={18} /> Add Vehicle
          </button>
        )}
      </div>

      {/* Filter Row above the DataTable */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <input 
          className="form-input" 
          style={{ maxWidth: 220 }}
          placeholder="Search registration/model..." 
          value={search} 
          onChange={e => setSearch(e.target.value)} 
        />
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

      {loading ? (
        <div className="loading-spinner"><div className="spinner"></div></div>
      ) : (
        <DataTable
          headers={headers}
          data={vehicles}
          renderRow={renderRow}
          itemsPerPage={10}
          emptyState={
            <div className="empty-state" style={{ padding: 40 }}>
              <Truck size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
              <p className="empty-state-title">No vehicles found</p>
              <p className="empty-state-text">Add a new vehicle or adjust your filters</p>
            </div>
          }
        />
      )}

      {/* Save Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editing ? 'Edit Vehicle' : 'Add Vehicle'} maxWidth={600}>
        <form onSubmit={handleSave}>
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
          <div className="modal-footer" style={{ marginTop: 20 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editing ? 'Update' : 'Add'} Vehicle</button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Vehicle" maxWidth={400}>
        <p className="confirm-text">Are you sure you want to delete this vehicle? This action cannot be undone.</p>
        <div className="modal-footer" style={{ marginTop: 20 }}>
          <button className="btn btn-secondary" onClick={() => setDeleteId(null)}>Cancel</button>
          <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
        </div>
      </Modal>
    </div>
  );
}

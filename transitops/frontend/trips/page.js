'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useAuth, useApi } from '@/frontend/contexts/AuthContext';
import { Map, Plus, Pencil, Search, X, CheckCircle, AlertCircle, ArrowRight, Send, Check, XCircle } from 'lucide-react';

const STATUS_BADGE = { Draft: 'badge-default', Dispatched: 'badge-info', Completed: 'badge-success', Cancelled: 'badge-danger' };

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

export default function TripsPage() {
  return <AppShell><TripsContent /></AppShell>;
}

function TripsContent() {
  const { user } = useAuth();
  const { apiFetch } = useApi();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [toast, setToast] = useState(null);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [createForm, setCreateForm] = useState({ source: '', destination: '', vehicle_id: '', driver_id: '', cargo_weight: '', planned_distance: '', revenue: '' });
  const [cargoError, setCargoError] = useState('');

  // Status modals
  const [dispatchTrip, setDispatchTrip] = useState(null);
  const [completeTrip, setCompleteTrip] = useState(null);
  const [cancelTrip, setCancelTrip] = useState(null);
  const [completeForm, setCompleteForm] = useState({ actual_distance: '', fuel_consumed: '', revenue: '' });

  const showToast = (type, message) => { setToast({ type, message }); setTimeout(() => setToast(null), 3000); };

  const fetchTrips = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (filterStatus) params.set('status', filterStatus);
      const res = await apiFetch(`/api/trips?${params}`);
      const data = await res.json();
      setTrips(data.trips || data.data || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [apiFetch, search, filterStatus]);

  useEffect(() => { fetchTrips(); }, [fetchTrips]);

  const openCreate = async () => {
    try {
      const [vRes, dRes] = await Promise.all([
        apiFetch('/api/vehicles?status=Available'),
        apiFetch('/api/drivers?status=Available'),
      ]);
      const vData = await vRes.json();
      const dData = await dRes.json();
      setVehicles(vData.vehicles || vData.data || []);
      setDrivers((dData.drivers || dData.data || []).filter(d => {
        const exp = new Date(d.license_expiry);
        return exp > new Date() && d.status !== 'Suspended';
      }));
    } catch (e) { console.error(e); }
    setCreateForm({ source: '', destination: '', vehicle_id: '', driver_id: '', cargo_weight: '', planned_distance: '', revenue: '' });
    setCargoError('');
    setShowCreate(true);
  };

  const handleCargoChange = (val) => {
    setCreateForm(f => ({ ...f, cargo_weight: val }));
    if (createForm.vehicle_id && val) {
      const v = vehicles.find(v => v.id == createForm.vehicle_id);
      if (v && parseFloat(val) > v.max_load_capacity) {
        setCargoError(`Exceeds max capacity of ${v.max_load_capacity} kg`);
      } else {
        setCargoError('');
      }
    } else {
      setCargoError('');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (cargoError) return;
    try {
      const body = {
        source: createForm.source,
        destination: createForm.destination,
        vehicle_id: parseInt(createForm.vehicle_id),
        driver_id: parseInt(createForm.driver_id),
        cargo_weight: parseFloat(createForm.cargo_weight),
        planned_distance: parseFloat(createForm.planned_distance),
        revenue: parseFloat(createForm.revenue) || 0,
      };
      const res = await apiFetch('/api/trips', { method: 'POST', body: JSON.stringify(body) });
      if (res.ok) {
        showToast('success', 'Trip created successfully');
        setShowCreate(false);
        fetchTrips();
      } else {
        const err = await res.json();
        showToast('error', err.error || 'Failed to create trip');
      }
    } catch (e) { showToast('error', e.message); }
  };

  const handleDispatch = async () => {
    try {
      const res = await apiFetch(`/api/trips/${dispatchTrip.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Dispatched' }),
      });
      if (res.ok) { showToast('success', 'Trip dispatched!'); setDispatchTrip(null); fetchTrips(); }
      else { const err = await res.json(); showToast('error', err.error || 'Dispatch failed'); }
    } catch (e) { showToast('error', e.message); }
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch(`/api/trips/${completeTrip.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status: 'Completed',
          actual_distance: parseFloat(completeForm.actual_distance),
          fuel_consumed: parseFloat(completeForm.fuel_consumed),
          revenue: parseFloat(completeForm.revenue),
        }),
      });
      if (res.ok) { showToast('success', 'Trip completed!'); setCompleteTrip(null); fetchTrips(); }
      else { const err = await res.json(); showToast('error', err.error || 'Complete failed'); }
    } catch (e) { showToast('error', e.message); }
  };

  const handleCancel = async () => {
    try {
      const res = await apiFetch(`/api/trips/${cancelTrip.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Cancelled' }),
      });
      if (res.ok) { showToast('success', 'Trip cancelled'); setCancelTrip(null); fetchTrips(); }
      else { const err = await res.json(); showToast('error', err.error || 'Cancel failed'); }
    } catch (e) { showToast('error', e.message); }
  };

  const canManage = ['fleet_manager', 'driver'].includes(user?.role);

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Trip Management</h1>
          <p className="page-subtitle">Create, dispatch, and manage trips</p>
        </div>
        {canManage && <button className="btn btn-primary" onClick={openCreate}><Plus size={18} /> Create Trip</button>}
      </div>

      <div className="table-container">
        <div className="table-toolbar">
          <div className="table-toolbar-left">
            <div className="search-input">
              <Search className="search-icon" size={16} />
              <input placeholder="Search trips..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>
        {loading ? <div className="loading-spinner"><div className="spinner"></div></div> : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Trip #</th><th>Route</th><th>Vehicle</th><th>Driver</th><th>Cargo (kg)</th><th>Distance (km)</th><th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {trips.map(t => (
                  <tr key={t.id}>
                    <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{t.trip_number}</td>
                    <td><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{t.source} <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} /> {t.destination}</span></td>
                    <td>{t.vehicle_reg || t.registration_number || '—'}</td>
                    <td>{t.driver_name || '—'}</td>
                    <td>{t.cargo_weight?.toLocaleString()}</td>
                    <td>{t.actual_distance || t.planned_distance}</td>
                    <td><span className={`badge badge-dot ${STATUS_BADGE[t.status]}`}>{t.status}</span></td>
                    {canManage && (
                      <td>
                        <div className="table-actions" style={{ gap: 6 }}>
                          {t.status === 'Draft' && (
                            <>
                              <button className="btn btn-primary btn-sm" onClick={() => setDispatchTrip(t)}><Send size={13} /> Dispatch</button>
                              <button className="btn btn-ghost btn-sm" style={{ color: 'var(--accent-danger)' }} onClick={() => setCancelTrip(t)}><XCircle size={13} /></button>
                            </>
                          )}
                          {t.status === 'Dispatched' && (
                            <>
                              <button className="btn btn-success btn-sm" onClick={() => { setCompleteTrip(t); setCompleteForm({ actual_distance: String(t.planned_distance), fuel_consumed: '', revenue: String(t.revenue || '') }); }}><Check size={13} /> Complete</button>
                              <button className="btn btn-danger btn-sm" onClick={() => setCancelTrip(t)}><XCircle size={13} /></button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {trips.length === 0 && (
                  <tr><td colSpan={8} className="empty-state" style={{ padding: 40 }}>
                    <Map size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
                    <p className="empty-state-title">No trips found</p>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Trip Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-content modal-lg" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><h3 className="modal-title">Create Trip</h3><button className="modal-close" onClick={() => setShowCreate(false)}><X size={20} /></button></div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Source *</label><input className="form-input" required value={createForm.source} onChange={e => setCreateForm({ ...createForm, source: e.target.value })} placeholder="e.g. Mumbai" /></div>
                  <div className="form-group"><label className="form-label">Destination *</label><input className="form-input" required value={createForm.destination} onChange={e => setCreateForm({ ...createForm, destination: e.target.value })} placeholder="e.g. Pune" /></div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Vehicle *</label>
                    <select className="form-select" required value={createForm.vehicle_id} onChange={e => { setCreateForm({ ...createForm, vehicle_id: e.target.value }); setCargoError(''); }}>
                      <option value="">Select vehicle</option>
                      {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number} - {v.name_model} ({v.max_load_capacity} kg)</option>)}
                    </select>
                    {vehicles.length === 0 && <p className="form-hint" style={{ color: 'var(--accent-warning)' }}>No available vehicles</p>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Driver *</label>
                    <select className="form-select" required value={createForm.driver_id} onChange={e => setCreateForm({ ...createForm, driver_id: e.target.value })}>
                      <option value="">Select driver</option>
                      {drivers.map(d => <option key={d.id} value={d.id}>{d.name} - {d.license_number}</option>)}
                    </select>
                    {drivers.length === 0 && <p className="form-hint" style={{ color: 'var(--accent-warning)' }}>No available drivers</p>}
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Cargo Weight (kg) *</label>
                    <input className="form-input" type="number" required min="0" value={createForm.cargo_weight} onChange={e => handleCargoChange(e.target.value)} />
                    {cargoError && <p className="form-error">{cargoError}</p>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Planned Distance (km) *</label>
                    <input className="form-input" type="number" required min="0" value={createForm.planned_distance} onChange={e => setCreateForm({ ...createForm, planned_distance: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Revenue (₹)</label>
                  <input className="form-input" type="number" min="0" value={createForm.revenue} onChange={e => setCreateForm({ ...createForm, revenue: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={!!cargoError}>Create Trip</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dispatch Confirmation */}
      {dispatchTrip && (
        <div className="modal-overlay" onClick={() => setDispatchTrip(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-header"><h3 className="modal-title">Dispatch Trip</h3><button className="modal-close" onClick={() => setDispatchTrip(null)}><X size={20} /></button></div>
            <div className="modal-body">
              <p className="confirm-text">Dispatch trip <span className="confirm-highlight">{dispatchTrip.trip_number}</span>?</p>
              <div className="detail-grid" style={{ marginTop: 16 }}>
                <div className="detail-item"><span className="detail-label">Route</span><span className="detail-value">{dispatchTrip.source} → {dispatchTrip.destination}</span></div>
                <div className="detail-item"><span className="detail-label">Cargo</span><span className="detail-value">{dispatchTrip.cargo_weight} kg</span></div>
              </div>
              <p style={{ marginTop: 16, fontSize: 13, color: 'var(--accent-info)' }}>⚡ Vehicle and driver will be set to "On Trip"</p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDispatchTrip(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleDispatch}><Send size={16} /> Dispatch</button>
            </div>
          </div>
        </div>
      )}

      {/* Complete Trip */}
      {completeTrip && (
        <div className="modal-overlay" onClick={() => setCompleteTrip(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header"><h3 className="modal-title">Complete Trip {completeTrip.trip_number}</h3><button className="modal-close" onClick={() => setCompleteTrip(null)}><X size={20} /></button></div>
            <form onSubmit={handleComplete}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Actual Distance (km) *</label><input className="form-input" type="number" required value={completeForm.actual_distance} onChange={e => setCompleteForm({ ...completeForm, actual_distance: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Fuel Consumed (liters) *</label><input className="form-input" type="number" required step="0.1" value={completeForm.fuel_consumed} onChange={e => setCompleteForm({ ...completeForm, fuel_consumed: e.target.value })} /></div>
                </div>
                <div className="form-group"><label className="form-label">Revenue (₹)</label><input className="form-input" type="number" value={completeForm.revenue} onChange={e => setCompleteForm({ ...completeForm, revenue: e.target.value })} /></div>
                <p style={{ marginTop: 12, fontSize: 13, color: 'var(--accent-success)' }}>✓ Vehicle and driver will be restored to "Available"</p>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setCompleteTrip(null)}>Cancel</button>
                <button type="submit" className="btn btn-success"><Check size={16} /> Complete Trip</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Confirmation */}
      {cancelTrip && (
        <div className="modal-overlay" onClick={() => setCancelTrip(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="modal-header"><h3 className="modal-title">Cancel Trip</h3><button className="modal-close" onClick={() => setCancelTrip(null)}><X size={20} /></button></div>
            <div className="modal-body">
              <p className="confirm-text">Cancel trip <span className="confirm-highlight">{cancelTrip.trip_number}</span> ({cancelTrip.source} → {cancelTrip.destination})?</p>
              {cancelTrip.status === 'Dispatched' && <p style={{ marginTop: 12, fontSize: 13, color: 'var(--accent-warning)' }}>⚠ Vehicle and driver will be restored to "Available"</p>}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setCancelTrip(null)}>Back</button>
              <button className="btn btn-danger" onClick={handleCancel}>Cancel Trip</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

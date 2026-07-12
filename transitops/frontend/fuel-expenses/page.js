'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useAuth, useApi } from '@/frontend/contexts/AuthContext';
import { Fuel, Plus, Search, X, CheckCircle, AlertCircle, DollarSign } from 'lucide-react';

const EXPENSE_TYPES = ['Fuel', 'Toll', 'Maintenance', 'Insurance', 'Parking', 'Fine', 'Other'];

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

export default function FuelExpensesPage() {
  return <AppShell><FuelExpensesContent /></AppShell>;
}

function FuelExpensesContent() {
  const { apiFetch } = useApi();
  const [activeTab, setActiveTab] = useState('fuel');
  const [fuelLogs, setFuelLogs] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [filterVehicle, setFilterVehicle] = useState('');
  const [filterType, setFilterType] = useState('');

  // Fuel form
  const [fuelForm, setFuelForm] = useState({ vehicle_id: '', trip_id: '', liters: '', cost: '', date: new Date().toISOString().slice(0, 10) });
  // Expense form
  const [expenseForm, setExpenseForm] = useState({ vehicle_id: '', trip_id: '', type: 'Toll', description: '', amount: '', date: new Date().toISOString().slice(0, 10) });

  const showToast = (type, message) => { setToast({ type, message }); setTimeout(() => setToast(null), 3000); };

  const fetchData = useCallback(async () => {
    try {
      const fParams = new URLSearchParams();
      if (filterVehicle) fParams.set('vehicle_id', filterVehicle);
      const eParams = new URLSearchParams();
      if (filterVehicle) eParams.set('vehicle_id', filterVehicle);
      if (filterType) eParams.set('type', filterType);

      const [fRes, eRes, vRes, tRes] = await Promise.all([
        apiFetch(`/api/fuel-logs?${fParams}`),
        apiFetch(`/api/expenses?${eParams}`),
        apiFetch('/api/vehicles'),
        apiFetch('/api/trips'),
      ]);
      const fData = await fRes.json();
      const eData = await eRes.json();
      const vData = await vRes.json();
      const tData = await tRes.json();
      setFuelLogs(fData.fuelLogs || fData.data || []);
      setExpenses(eData.expenses || eData.data || []);
      setVehicles(vData.vehicles || vData.data || []);
      setTrips(tData.trips || tData.data || []);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [apiFetch, filterVehicle, filterType]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleAddFuel = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/fuel-logs', {
        method: 'POST',
        body: JSON.stringify({
          vehicle_id: parseInt(fuelForm.vehicle_id),
          trip_id: fuelForm.trip_id ? parseInt(fuelForm.trip_id) : null,
          liters: parseFloat(fuelForm.liters),
          cost: parseFloat(fuelForm.cost),
          date: fuelForm.date,
        }),
      });
      if (res.ok) { showToast('success', 'Fuel log added'); setShowModal(false); fetchData(); }
      else { const err = await res.json(); showToast('error', err.error || 'Failed'); }
    } catch (e) { showToast('error', e.message); }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          vehicle_id: parseInt(expenseForm.vehicle_id),
          trip_id: expenseForm.trip_id ? parseInt(expenseForm.trip_id) : null,
          type: expenseForm.type,
          description: expenseForm.description,
          amount: parseFloat(expenseForm.amount),
          date: expenseForm.date,
        }),
      });
      if (res.ok) { showToast('success', 'Expense added'); setShowModal(false); fetchData(); }
      else { const err = await res.json(); showToast('error', err.error || 'Failed'); }
    } catch (e) { showToast('error', e.message); }
  };

  // Cost summary per vehicle
  const costSummary = vehicles.map(v => {
    const vFuel = fuelLogs.filter(f => f.vehicle_id === v.id).reduce((sum, f) => sum + (f.cost || 0), 0);
    const vMaint = expenses.filter(e => e.vehicle_id === v.id && e.type === 'Maintenance').reduce((sum, e) => sum + (e.amount || 0), 0);
    const vOther = expenses.filter(e => e.vehicle_id === v.id && e.type !== 'Maintenance').reduce((sum, e) => sum + (e.amount || 0), 0);
    return { ...v, fuelCost: vFuel, maintCost: vMaint, otherCost: vOther, totalCost: vFuel + vMaint + vOther };
  }).filter(v => v.totalCost > 0).sort((a, b) => b.totalCost - a.totalCost);

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Fuel & Expenses</h1>
          <p className="page-subtitle">Track fuel consumption and operational expenses</p>
        </div>
        <button className="btn btn-primary" onClick={() => {
          if (activeTab === 'fuel') setFuelForm({ vehicle_id: '', trip_id: '', liters: '', cost: '', date: new Date().toISOString().slice(0, 10) });
          else setExpenseForm({ vehicle_id: '', trip_id: '', type: 'Toll', description: '', amount: '', date: new Date().toISOString().slice(0, 10) });
          setShowModal(true);
        }}>
          <Plus size={18} /> {activeTab === 'fuel' ? 'Add Fuel Log' : activeTab === 'expenses' ? 'Add Expense' : 'Add Record'}
        </button>
      </div>

      <div className="tabs">
        <button className={`tab ${activeTab === 'fuel' ? 'active' : ''}`} onClick={() => setActiveTab('fuel')}>Fuel Logs</button>
        <button className={`tab ${activeTab === 'expenses' ? 'active' : ''}`} onClick={() => setActiveTab('expenses')}>Expenses</button>
        <button className={`tab ${activeTab === 'summary' ? 'active' : ''}`} onClick={() => setActiveTab('summary')}>Cost Summary</button>
      </div>

      {activeTab === 'fuel' && (
        <div className="table-container">
          <div className="table-toolbar">
            <div className="table-toolbar-left">
              <select className="filter-select" value={filterVehicle} onChange={e => setFilterVehicle(e.target.value)}>
                <option value="">All Vehicles</option>
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
              </select>
            </div>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead><tr><th>Vehicle</th><th>Trip #</th><th>Liters</th><th>Cost (₹)</th><th>Date</th></tr></thead>
              <tbody>
                {fuelLogs.map(f => (
                  <tr key={f.id}>
                    <td style={{ fontWeight: 500 }}>{f.vehicle_reg || f.registration_number || `#${f.vehicle_id}`}</td>
                    <td>{f.trip_number || (f.trip_id ? `#${f.trip_id}` : '—')}</td>
                    <td>{f.liters?.toFixed(1)}</td>
                    <td>₹{(f.cost || 0).toLocaleString('en-IN')}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{f.date}</td>
                  </tr>
                ))}
                {fuelLogs.length === 0 && <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>No fuel logs</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="table-container">
          <div className="table-toolbar">
            <div className="table-toolbar-left">
              <select className="filter-select" value={filterVehicle} onChange={e => setFilterVehicle(e.target.value)}>
                <option value="">All Vehicles</option>
                {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
              </select>
              <select className="filter-select" value={filterType} onChange={e => setFilterType(e.target.value)}>
                <option value="">All Types</option>
                {EXPENSE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead><tr><th>Vehicle</th><th>Trip #</th><th>Type</th><th>Description</th><th>Amount (₹)</th><th>Date</th></tr></thead>
              <tbody>
                {expenses.map(e => (
                  <tr key={e.id}>
                    <td style={{ fontWeight: 500 }}>{e.vehicle_reg || e.registration_number || `#${e.vehicle_id}`}</td>
                    <td>{e.trip_number || (e.trip_id ? `#${e.trip_id}` : '—')}</td>
                    <td><span className="badge badge-purple">{e.type}</span></td>
                    <td>{e.description || '—'}</td>
                    <td>₹{(e.amount || 0).toLocaleString('en-IN')}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{e.date}</td>
                  </tr>
                ))}
                {expenses.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>No expenses</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'summary' && (
        <div className="grid-2" style={{ marginTop: 4 }}>
          {costSummary.map(v => (
            <div className="card" key={v.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{v.name_model}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{v.registration_number}</div>
                </div>
                <DollarSign size={20} style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div className="summary-row"><span className="summary-label">Fuel Cost</span><span className="summary-value">₹{v.fuelCost.toLocaleString('en-IN')}</span></div>
              <div className="summary-row"><span className="summary-label">Maintenance Cost</span><span className="summary-value">₹{v.maintCost.toLocaleString('en-IN')}</span></div>
              <div className="summary-row"><span className="summary-label">Other Expenses</span><span className="summary-value">₹{v.otherCost.toLocaleString('en-IN')}</span></div>
              <div className="summary-row" style={{ borderTop: '2px solid var(--accent-primary)', paddingTop: 12, marginTop: 4 }}>
                <span className="summary-label" style={{ fontWeight: 600 }}>Total</span>
                <span className="summary-total">₹{v.totalCost.toLocaleString('en-IN')}</span>
              </div>
            </div>
          ))}
          {costSummary.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
              <Fuel size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
              <p className="empty-state-title">No cost data available</p>
            </div>
          )}
        </div>
      )}

      {/* Add Fuel/Expense Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{activeTab === 'fuel' ? 'Add Fuel Log' : 'Add Expense'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}><X size={20} /></button>
            </div>

            {activeTab === 'fuel' ? (
              <form onSubmit={handleAddFuel}>
                <div className="modal-body">
                  <div className="form-group">
                    <label className="form-label">Vehicle *</label>
                    <select className="form-select" required value={fuelForm.vehicle_id} onChange={e => setFuelForm({ ...fuelForm, vehicle_id: e.target.value })}>
                      <option value="">Select vehicle</option>
                      {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number} - {v.name_model}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Trip (optional)</label>
                    <select className="form-select" value={fuelForm.trip_id} onChange={e => setFuelForm({ ...fuelForm, trip_id: e.target.value })}>
                      <option value="">None</option>
                      {trips.filter(t => ['Dispatched', 'Completed'].includes(t.status)).map(t => <option key={t.id} value={t.id}>{t.trip_number} ({t.source}→{t.destination})</option>)}
                    </select>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label className="form-label">Liters *</label><input className="form-input" type="number" step="0.1" required value={fuelForm.liters} onChange={e => setFuelForm({ ...fuelForm, liters: e.target.value })} /></div>
                    <div className="form-group"><label className="form-label">Cost (₹) *</label><input className="form-input" type="number" required value={fuelForm.cost} onChange={e => setFuelForm({ ...fuelForm, cost: e.target.value })} /></div>
                  </div>
                  <div className="form-group"><label className="form-label">Date *</label><input className="form-input" type="date" required value={fuelForm.date} onChange={e => setFuelForm({ ...fuelForm, date: e.target.value })} /></div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Add Fuel Log</button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAddExpense}>
                <div className="modal-body">
                  <div className="form-group">
                    <label className="form-label">Vehicle *</label>
                    <select className="form-select" required value={expenseForm.vehicle_id} onChange={e => setExpenseForm({ ...expenseForm, vehicle_id: e.target.value })}>
                      <option value="">Select vehicle</option>
                      {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number} - {v.name_model}</option>)}
                    </select>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Type *</label>
                      <select className="form-select" value={expenseForm.type} onChange={e => setExpenseForm({ ...expenseForm, type: e.target.value })}>
                        {EXPENSE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="form-group"><label className="form-label">Amount (₹) *</label><input className="form-input" type="number" required value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })} /></div>
                  </div>
                  <div className="form-group"><label className="form-label">Description</label><input className="form-input" value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} /></div>
                  <div className="form-group"><label className="form-label">Date *</label><input className="form-input" type="date" required value={expenseForm.date} onChange={e => setExpenseForm({ ...expenseForm, date: e.target.value })} /></div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Add Expense</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

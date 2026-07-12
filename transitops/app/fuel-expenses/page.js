'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/app/components/AppShell';
import { useAuth, useApi } from '@/app/contexts/AuthContext';
import Modal from '@/app/components/Modal';
import DataTable from '@/app/components/DataTable';
import Toast from '@/app/components/Toast';
import { Fuel, Plus, DollarSign } from 'lucide-react';

const EXPENSE_TYPES = ['Fuel', 'Toll', 'Maintenance', 'Insurance', 'Parking', 'Fine', 'Other'];

export default function FuelExpensesPage() {
  return <AppShell><FuelExpensesContent /></AppShell>;
}

function FuelExpensesContent() {
  const { user } = useAuth();
  const { apiFetch } = useApi();
  
  const [activeTab, setActiveTab] = useState('fuel');
  const [fuelLogs, setFuelLogs] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  
  // Modals state
  const [showModal, setShowModal] = useState(false);
  
  // Search and server-side filters
  const [filterVehicle, setFilterVehicle] = useState('');
  const [filterType, setFilterType] = useState('');

  // Fuel Form state
  const [fuelForm, setFuelForm] = useState({ 
    vehicle_id: '', 
    trip_id: '', 
    liters: '', 
    cost: '', 
    date: new Date().toISOString().slice(0, 10) 
  });
  
  // Expense Form state
  const [expenseForm, setExpenseForm] = useState({ 
    vehicle_id: '', 
    trip_id: '', 
    type: 'Toll', 
    description: '', 
    amount: '', 
    date: new Date().toISOString().slice(0, 10) 
  });

  const showToast = (type, message) => { 
    setToast({ type, message }); 
    setTimeout(() => setToast(null), 3000); 
  };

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
      
      setFuelLogs(fData.fuelLogs || []);
      setExpenses(eData.expenses || []);
      setVehicles(vData.vehicles || []);
      setTrips(tData.trips || []);
    } catch (e) { 
      console.error(e); 
    }
    setLoading(false);
  }, [apiFetch, filterVehicle, filterType]);

  useEffect(() => { 
    fetchData(); 
  }, [fetchData]);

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
      if (res.ok) { 
        showToast('success', 'Fuel log recorded successfully'); 
        setShowModal(false); 
        fetchData(); 
      } else { 
        const err = await res.json(); 
        showToast('error', err.error || 'Failed to save log'); 
      }
    } catch (e) { 
      showToast('error', e.message); 
    }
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
      if (res.ok) { 
        showToast('success', 'Expense recorded successfully'); 
        setShowModal(false); 
        fetchData(); 
      } else { 
        const err = await res.json(); 
        showToast('error', err.error || 'Failed to save expense'); 
      }
    } catch (e) { 
      showToast('error', e.message); 
    }
  };

  // Compute operational costs summary per vehicle
  const costSummary = vehicles.map(v => {
    const vFuel = fuelLogs.filter(f => f.vehicle_id === v.id).reduce((sum, f) => sum + (f.cost || 0), 0);
    const vMaint = expenses.filter(e => e.vehicle_id === v.id && e.type === 'Maintenance').reduce((sum, e) => sum + (e.amount || 0), 0);
    const vOther = expenses.filter(e => e.vehicle_id === v.id && e.type !== 'Maintenance').reduce((sum, e) => sum + (e.amount || 0), 0);
    return { ...v, fuelCost: vFuel, maintCost: vMaint, otherCost: vOther, totalCost: vFuel + vMaint + vOther };
  }).filter(v => v.totalCost > 0).sort((a, b) => b.totalCost - a.totalCost);

  const canEdit = ['fleet_manager', 'driver', 'financial_analyst'].includes(user?.role);

  // Headers definitions
  const fuelHeaders = [
    { key: 'vehicle_reg', label: 'Vehicle', sortable: true },
    { key: 'trip_number', label: 'Trip #', sortable: true },
    { key: 'liters', label: 'Liters', sortable: true },
    { key: 'cost', label: 'Cost (₹)', sortable: true },
    { key: 'date', label: 'Date', sortable: true }
  ];

  const expenseHeaders = [
    { key: 'vehicle_reg', label: 'Vehicle', sortable: true },
    { key: 'trip_number', label: 'Trip #', sortable: true },
    { key: 'type', label: 'Type', sortable: true },
    { key: 'description', label: 'Description', sortable: false },
    { key: 'amount', label: 'Amount (₹)', sortable: true },
    { key: 'date', label: 'Date', sortable: true }
  ];

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;

  return (
    <div className="animate-fade-in">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="page-header">
        <div>
          <h1 className="page-title">Fuel & Expenses</h1>
          <p className="page-subtitle">Track logs, fuel consumption, tolls, and maintenance operational costs</p>
        </div>
        {canEdit && activeTab !== 'summary' && (
          <button 
            className="btn btn-primary" 
            onClick={() => {
              if (activeTab === 'fuel') {
                setFuelForm({ 
                  vehicle_id: '', 
                  trip_id: '', 
                  liters: '', 
                  cost: '', 
                  date: new Date().toISOString().slice(0, 10) 
                });
              } else {
                setExpenseForm({ 
                  vehicle_id: '', 
                  trip_id: '', 
                  type: 'Toll', 
                  description: '', 
                  amount: '', 
                  date: new Date().toISOString().slice(0, 10) 
                });
              }
              setShowModal(true);
            }}
          >
            <Plus size={18} /> {activeTab === 'fuel' ? 'Add Fuel Log' : 'Add Expense'}
          </button>
        )}
      </div>

      <div className="tabs">
        <button className={`tab ${activeTab === 'fuel' ? 'active' : ''}`} onClick={() => setActiveTab('fuel')}>Fuel Logs</button>
        <button className={`tab ${activeTab === 'expenses' ? 'active' : ''}`} onClick={() => setActiveTab('expenses')}>Expenses</button>
        <button className={`tab ${activeTab === 'summary' ? 'active' : ''}`} onClick={() => setActiveTab('summary')}>Cost Summary</button>
      </div>

      {/* Fuel logs Tab */}
      {activeTab === 'fuel' && (
        <div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <select className="filter-select" value={filterVehicle} onChange={e => setFilterVehicle(e.target.value)}>
              <option value="">All Vehicles</option>
              {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
            </select>
          </div>
          <DataTable
            headers={fuelHeaders}
            data={fuelLogs}
            renderRow={(f) => (
              <tr key={f.id}>
                <td style={{ fontWeight: 500 }}>{f.vehicle_reg || `#${f.vehicle_id}`}</td>
                <td>{f.trip_number || '—'}</td>
                <td>{f.liters?.toFixed(1)} L</td>
                <td>₹{(f.cost || 0).toLocaleString('en-IN')}</td>
                <td style={{ color: 'var(--text-secondary)' }}>{f.date}</td>
              </tr>
            )}
            itemsPerPage={10}
            emptyState={
              <div className="empty-state" style={{ padding: 40 }}>
                <Fuel size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
                <p className="empty-state-title">No fuel logs found</p>
              </div>
            }
          />
        </div>
      )}

      {/* Expenses Tab */}
      {activeTab === 'expenses' && (
        <div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
            <select className="filter-select" value={filterVehicle} onChange={e => setFilterVehicle(e.target.value)}>
              <option value="">All Vehicles</option>
              {vehicles.map(v => <option key={v.id} value={v.id}>{v.registration_number}</option>)}
            </select>
            <select className="filter-select" value={filterType} onChange={e => setFilterType(e.target.value)}>
              <option value="">All Types</option>
              {EXPENSE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <DataTable
            headers={expenseHeaders}
            data={expenses}
            renderRow={(e) => (
              <tr key={e.id}>
                <td style={{ fontWeight: 500 }}>{e.vehicle_reg || `#${e.vehicle_id}`}</td>
                <td>{e.trip_number || '—'}</td>
                <td><span className="badge badge-purple">{e.type}</span></td>
                <td>{e.description || '—'}</td>
                <td>₹{(e.amount || 0).toLocaleString('en-IN')}</td>
                <td style={{ color: 'var(--text-secondary)' }}>{e.date}</td>
              </tr>
            )}
            itemsPerPage={10}
            emptyState={
              <div className="empty-state" style={{ padding: 40 }}>
                <DollarSign size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
                <p className="empty-state-title">No expenses found</p>
              </div>
            }
          />
        </div>
      )}

      {/* Cost Summary Tab */}
      {activeTab === 'summary' && (
        <div className="grid-2" style={{ marginTop: 4 }}>
          {costSummary.map(v => (
            <div className="card" key={v.id} style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 16 }}>{v.name_model}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{v.registration_number}</div>
                </div>
                <DollarSign size={20} style={{ color: 'var(--accent-primary)' }} />
              </div>
              <div className="summary-row"><span className="summary-label">Fuel Costs</span><span className="summary-value">₹{v.fuelCost.toLocaleString('en-IN')}</span></div>
              <div className="summary-row"><span className="summary-label">Maintenance Costs</span><span className="summary-value">₹{v.maintCost.toLocaleString('en-IN')}</span></div>
              <div className="summary-row"><span className="summary-label">Other Expenses</span><span className="summary-value">₹{v.otherCost.toLocaleString('en-IN')}</span></div>
              <div className="summary-row" style={{ borderTop: '2px solid var(--accent-primary)', paddingTop: 12, marginTop: 12 }}>
                <span className="summary-label" style={{ fontWeight: 600 }}>Total Operational Cost</span>
                <span className="summary-total" style={{ color: 'var(--accent-primary)', fontWeight: 700, fontSize: 18 }}>₹{v.totalCost.toLocaleString('en-IN')}</span>
              </div>
            </div>
          ))}
          {costSummary.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1 / -1', padding: 40 }}>
              <Fuel size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
              <p className="empty-state-title">No cost data available</p>
            </div>
          )}
        </div>
      )}

      {/* Create Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={activeTab === 'fuel' ? 'Add Fuel Log' : 'Add Expense'} maxWidth={500}>
        {activeTab === 'fuel' ? (
          <form onSubmit={handleAddFuel}>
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
                {trips.filter(t => ['Dispatched', 'Completed'].includes(t.status)).map(t => (
                  <option key={t.id} value={t.id}>{t.trip_number} ({t.source}→{t.destination})</option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Liters *</label>
                <input className="form-input" type="number" step="0.1" required value={fuelForm.liters} onChange={e => setFuelForm({ ...fuelForm, liters: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Cost (₹) *</label>
                <input className="form-input" type="number" required value={fuelForm.cost} onChange={e => setFuelForm({ ...fuelForm, cost: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Date *</label>
              <input className="form-input" type="date" required value={fuelForm.date} onChange={e => setFuelForm({ ...fuelForm, date: e.target.value })} />
            </div>
            <div className="modal-footer" style={{ marginTop: 20 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Add Fuel Log</button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleAddExpense}>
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
              <div className="form-group">
                <label className="form-label">Amount (₹) *</label>
                <input className="form-input" type="number" required value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <input className="form-input" value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} placeholder="e.g. Highway toll fee" />
            </div>
            <div className="form-group">
              <label className="form-label">Date *</label>
              <input className="form-input" type="date" required value={expenseForm.date} onChange={e => setExpenseForm({ ...expenseForm, date: e.target.value })} />
            </div>
            <div className="modal-footer" style={{ marginTop: 20 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Add Expense</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

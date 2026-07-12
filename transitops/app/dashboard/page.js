'use client';

import { useState, useEffect, useCallback } from 'react';
import AppShell from '@/app/components/AppShell';
import { useApi } from '@/app/contexts/AuthContext';
import KPICard from '@/app/components/KPICard';
import { DoughnutChart, BarChart, LineChart } from '@/app/components/Charts';
import { 
  Truck, 
  Users, 
  Map, 
  Wrench, 
  TrendingUp, 
  CheckCircle, 
  Clock,
  AlertTriangle,
  Activity,
  Calendar,
  Fuel,
  DollarSign
} from 'lucide-react';

const TYPES = ['Truck', 'Van', 'SUV', 'Bus', 'Pickup', 'Sedan'];
const STATUSES = ['Available', 'On Trip', 'In Shop', 'Retired'];
const REGIONS = ['North', 'South', 'West', 'East', 'Default'];

export default function DashboardPage() {
  return <AppShell><DashboardContent /></AppShell>;
}

function DashboardContent() {
  const { apiFetch } = useApi();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expiringDrivers, setExpiringDrivers] = useState([]);

  // Filters
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterRegion, setFilterRegion] = useState('');

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType) params.set('type', filterType);
      if (filterStatus) params.set('status', filterStatus);
      if (filterRegion) params.set('region', filterRegion);

      const res = await apiFetch(`/api/dashboard?${params}`);
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, [apiFetch, filterType, filterStatus, filterRegion]);

  const fetchDriverAlerts = useCallback(async () => {
    try {
      const res = await apiFetch('/api/drivers');
      const json = await res.json();
      const drivers = json.drivers || [];
      const today = new Date();
      
      const alerts = drivers.map(d => {
        const expiry = new Date(d.license_expiry);
        const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
        return { ...d, diffDays };
      }).filter(d => d.diffDays <= 30); // expired or expiring in 30 days
      
      setExpiringDrivers(alerts);
    } catch (e) {
      console.error(e);
    }
  }, [apiFetch]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  useEffect(() => {
    fetchDriverAlerts();
  }, [fetchDriverAlerts]);

  if (loading && !data) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><p className="empty-state-title">Failed to load dashboard</p></div>;

  const kpis = [
    { label: 'Total Vehicles', value: data.totalVehicles || 0, icon: Truck, color: 'indigo' },
    { label: 'Available Vehicles', value: data.availableVehicles || 0, icon: CheckCircle, color: 'green' },
    { label: 'In Maintenance', value: data.inShopVehicles || 0, icon: Wrench, color: 'amber' },
    { label: 'Active Trips', value: data.activeTrips || 0, icon: Map, color: 'blue' },
    { label: 'Pending Trips', value: data.pendingTrips || 0, icon: Clock, color: 'purple' },
    { label: 'Drivers On Duty', value: data.onDutyDrivers || 0, icon: Users, color: 'indigo' },
    { label: 'Fleet Utilization', value: `${(data.fleetUtilization || 0).toFixed(1)}%`, icon: TrendingUp, color: 'green' },
  ];

  // Chart 1: Trip Status distribution (Doughnut)
  const tripStatusData = {
    labels: data.tripStatusDistribution?.map(d => d.status) || [],
    datasets: [{
      data: data.tripStatusDistribution?.map(d => d.count) || [],
      backgroundColor: ['rgba(148,163,184,0.6)', 'rgba(59,130,246,0.7)', 'rgba(16,185,129,0.7)', 'rgba(239,68,68,0.7)'],
      borderWidth: 0,
    }],
  };

  // Chart 2: Vehicle Type distribution (Doughnut/Pie)
  const vehicleTypeData = {
    labels: data.vehicleTypeDistribution?.map(d => d.type) || [],
    datasets: [{
      data: data.vehicleTypeDistribution?.map(d => d.count) || [],
      backgroundColor: ['rgba(99,102,241,0.7)', 'rgba(139,92,246,0.7)', 'rgba(16,185,129,0.7)', 'rgba(245,158,11,0.7)', 'rgba(59,130,246,0.7)', 'rgba(236,72,153,0.7)'],
      borderWidth: 0,
    }],
  };

  // Chart 3: Monthly Trips (Bar)
  const monthlyTripsData = {
    labels: data.monthlyTrips?.map(d => d.month) || [],
    datasets: [{
      label: 'Trips Dispatched',
      data: data.monthlyTrips?.map(d => d.count) || [],
      backgroundColor: 'rgba(99,102,241,0.7)',
      borderRadius: 4,
    }]
  };

  // Chart 4: Fuel Consumption Trend (Line)
  const fuelTrendData = {
    labels: data.fuelConsumptionTrend?.map(d => d.date) || [],
    datasets: [
      {
        label: 'Fuel Cost (₹)',
        data: data.fuelConsumptionTrend?.map(d => d.cost) || [],
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139,92,246,0.1)',
        fill: true,
        tension: 0.2,
      },
      {
        label: 'Liters',
        data: data.fuelConsumptionTrend?.map(d => d.liters) || [],
        borderColor: '#10b981',
        backgroundColor: 'rgba(16,185,129,0.1)',
        fill: true,
        tension: 0.2,
        yAxisID: 'y1',
      }
    ]
  };

  const fuelTrendOptions = {
    scales: {
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        grid: { color: 'rgba(148,163,184,0.08)' }
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        grid: { drawOnChartArea: false }, // avoid grid line clash
      },
    }
  };

  // Create combined activity list
  const activityList = [];
  (data.recentTrips || []).forEach(t => {
    activityList.push({
      id: `trip-${t.id}`,
      type: 'trip',
      title: `Trip ${t.trip_number}`,
      desc: `${t.source} → ${t.destination} is ${t.status}`,
      date: new Date(t.created_at),
      icon: Map,
      color: t.status === 'Completed' ? 'green' : t.status === 'Dispatched' ? 'blue' : 'gray'
    });
  });

  (data.recentMaintenance || []).forEach(m => {
    activityList.push({
      id: `maint-${m.id}`,
      type: 'maintenance',
      title: `Maintenance: ${m.type}`,
      desc: `${m.vehicle_name || m.vehicle_reg || 'Vehicle'} set to ${m.status}`,
      date: new Date(m.created_at),
      icon: Wrench,
      color: m.status === 'Closed' ? 'green' : 'amber'
    });
  });

  (data.recentExpenses || []).forEach(e => {
    activityList.push({
      id: `exp-${e.id}`,
      type: 'expense',
      title: `${e.type} Expense Logged`,
      desc: `Cost: ₹${e.amount} - ${e.description || 'no details'}`,
      date: new Date(e.date),
      icon: DollarSign,
      color: 'purple'
    });
  });

  activityList.sort((a, b) => b.date - a.date);

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ marginBottom: 16 }}>
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Fleet operations overview and controls</p>
        </div>

        {/* Dashboard Filter Bar */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 12 }}>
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
            {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {/* Driver License Expiry Alerts Banner */}
      {expiringDrivers.length > 0 && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.12)',
          border: '1px solid rgba(239, 68, 68, 0.25)',
          borderRadius: 12,
          padding: 16,
          marginBottom: 24,
          display: 'flex',
          gap: 16,
          alignItems: 'flex-start'
        }}>
          <AlertTriangle size={24} style={{ color: 'var(--accent-danger)', flexShrink: 0, marginTop: 2 }} />
          <div>
            <h4 style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: 15, marginBottom: 4 }}>License Expiry Alerts</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {expiringDrivers.map(d => (
                <p key={d.id} style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  Driver <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{d.name}</span>'s license ({d.license_number}) 
                  {d.diffDays < 0 ? (
                    <span style={{ color: 'var(--accent-danger)', fontWeight: 600 }}> has expired!</span>
                  ) : (
                    <span> expires in <span style={{ color: 'var(--accent-warning)', fontWeight: 600 }}>{d.diffDays} days</span> (Expiry: {d.license_expiry})</span>
                  )}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="kpi-grid">
        {kpis.map((kpi, i) => (
          <KPICard 
            key={kpi.label}
            label={kpi.label} 
            value={kpi.value} 
            icon={kpi.icon} 
            color={kpi.color} 
            index={i} 
          />
        ))}
      </div>

      {/* Charts Grid */}
      <div className="charts-grid" style={{ marginTop: 24 }}>
        <div className="chart-container">
          <h3 className="chart-title">Trip Status Distribution</h3>
          <div className="chart-wrapper">
            <DoughnutChart data={tripStatusData} />
          </div>
        </div>

        <div className="chart-container">
          <h3 className="chart-title">Vehicle Type Breakdown</h3>
          <div className="chart-wrapper">
            <DoughnutChart data={vehicleTypeData} cutout="50%" />
          </div>
        </div>

        <div className="chart-container">
          <h3 className="chart-title">Monthly Trip Volume</h3>
          <div className="chart-wrapper">
            <BarChart data={monthlyTripsData} />
          </div>
        </div>

        <div className="chart-container">
          <h3 className="chart-title">Fuel Costs & Liters Trend</h3>
          <div className="chart-wrapper">
            <LineChart data={fuelTrendData} options={fuelTrendOptions} />
          </div>
        </div>
      </div>

      {/* Activity Feed and Recent Table */}
      <div className="grid-2" style={{ marginTop: 24 }}>
        
        {/* Recent Activity Feed */}
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <Activity size={20} style={{ color: 'var(--accent-primary)' }} />
            <h3 style={{ fontSize: 16, fontWeight: 600 }}>Recent Activity Feed</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxHeight: 400, overflowY: 'auto', paddingRight: 4 }}>
            {activityList.slice(0, 10).map((act, index) => {
              const ActIcon = act.icon;
              return (
                <div key={act.id} style={{ display: 'flex', gap: 14 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      background: `rgba(99, 102, 241, 0.1)`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: `1px solid var(--border-color)`
                    }}>
                      <ActIcon size={16} style={{ color: `var(--accent-${act.color === 'green' ? 'success' : act.color === 'blue' ? 'info' : act.color === 'amber' ? 'warning' : 'primary'})` }} />
                    </div>
                    {index < activityList.slice(0, 10).length - 1 && (
                      <div style={{ width: 1, flex: 1, background: 'var(--border-color)', margin: '4px 0' }} />
                    )}
                  </div>
                  <div style={{ paddingBottom: 12 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{act.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{act.desc}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <Calendar size={10} />
                      {act.date.toLocaleDateString()} {act.date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              );
            })}
            {activityList.length === 0 && (
              <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, padding: 20 }}>No recent activities</p>
            )}
          </div>
        </div>

        {/* Recent Trips List Card */}
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <Map size={20} style={{ color: 'var(--accent-primary)' }} />
            <h3 style={{ fontSize: 16, fontWeight: 600 }}>Active Deliveries</h3>
          </div>
          <div className="table-responsive" style={{ maxHeight: 400, overflowY: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Trip #</th><th>Route</th><th>Vehicle</th><th>Driver</th>
                </tr>
              </thead>
              <tbody>
                {(data.recentTrips || []).filter(t => t.status === 'Dispatched').map((trip) => (
                  <tr key={trip.id}>
                    <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{trip.trip_number}</td>
                    <td>{trip.source} → {trip.destination}</td>
                    <td>{trip.vehicle_reg || '-'}</td>
                    <td>{trip.driver_name || '-'}</td>
                  </tr>
                ))}
                {(data.recentTrips || []).filter(t => t.status === 'Dispatched').length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>
                      No active deliveries currently on route
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}

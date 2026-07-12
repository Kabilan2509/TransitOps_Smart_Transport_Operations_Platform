'use client';

import { useState, useEffect } from 'react';
import AppShell from '@/app/components/AppShell';
import { useApi } from '@/app/contexts/AuthContext';
import { Truck, Users, Map, Wrench, TrendingUp, CheckCircle, Clock } from 'lucide-react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);
if (typeof window !== 'undefined') {
  ChartJS.defaults.color = '#94a3b8';
  ChartJS.defaults.borderColor = 'rgba(148,163,184,0.1)';
}

const STATUS_BADGES = {
  Draft: 'badge-default',
  Dispatched: 'badge-info',
  Completed: 'badge-success',
  Cancelled: 'badge-danger',
};

export default function DashboardPage() {
  return <AppShell><DashboardContent /></AppShell>;
}

function DashboardContent() {
  const { apiFetch } = useApi();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch('/api/dashboard');
        const json = await res.json();
        setData(json);
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    })();
  }, [apiFetch]);

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><p className="empty-state-title">Failed to load dashboard</p></div>;

  const kpis = [
    { label: 'Total Vehicles', value: data.totalVehicles || 0, icon: Truck, color: 'indigo' },
    { label: 'Available', value: data.availableVehicles || 0, icon: CheckCircle, color: 'green' },
    { label: 'In Maintenance', value: data.inShopVehicles || 0, icon: Wrench, color: 'amber' },
    { label: 'Active Trips', value: data.activeTrips || 0, icon: Map, color: 'blue' },
    { label: 'Pending Trips', value: data.pendingTrips || 0, icon: Clock, color: 'purple' },
    { label: 'Drivers On Duty', value: data.onDutyDrivers || 0, icon: Users, color: 'indigo' },
    { label: 'Fleet Utilization', value: `${(data.fleetUtilization || 0).toFixed(1)}%`, icon: TrendingUp, color: 'green' },
  ];

  const tripStatusData = {
    labels: data.tripStatusDistribution?.map((d) => d.status) || [],
    datasets: [{
      data: data.tripStatusDistribution?.map((d) => d.count) || [],
      backgroundColor: ['rgba(148,163,184,0.6)', 'rgba(59,130,246,0.7)', 'rgba(16,185,129,0.7)', 'rgba(239,68,68,0.7)'],
      borderWidth: 0,
    }],
  };

  const vehicleTypeData = {
    labels: data.vehicleTypeDistribution?.map((d) => d.type) || [],
    datasets: [{
      data: data.vehicleTypeDistribution?.map((d) => d.count) || [],
      backgroundColor: ['rgba(99,102,241,0.7)', 'rgba(139,92,246,0.7)', 'rgba(16,185,129,0.7)', 'rgba(245,158,11,0.7)', 'rgba(59,130,246,0.7)', 'rgba(236,72,153,0.7)'],
      borderWidth: 0,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          padding: 16,
          usePointStyle: true,
          pointStyle: 'circle',
          font: { size: 12 },
        },
      },
    },
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Fleet operations overview</p>
        </div>
      </div>

      <div className="kpi-grid">
        {kpis.map((kpi, i) => {
          const Icon = kpi.icon;
          return (
            <div
              className={`kpi-card animate-slide-up stagger-${i + 1}`}
              key={kpi.label}
              style={{ '--kpi-color': `var(--accent-${kpi.color === 'indigo' ? 'primary' : kpi.color === 'green' ? 'success' : kpi.color === 'amber' ? 'warning' : kpi.color === 'blue' ? 'info' : 'secondary'})` }}
            >
              <div className={`kpi-icon ${kpi.color}`}><Icon size={22} /></div>
              <div className="kpi-content">
                <div className="kpi-value">{kpi.value}</div>
                <div className="kpi-label">{kpi.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="charts-grid">
        <div className="chart-container">
          <h3 className="chart-title">Trip Status Distribution</h3>
          <div className="chart-wrapper"><Doughnut data={tripStatusData} options={{ ...chartOptions, cutout: '65%' }} /></div>
        </div>
        <div className="chart-container">
          <h3 className="chart-title">Vehicle Type Breakdown</h3>
          <div className="chart-wrapper"><Doughnut data={vehicleTypeData} options={chartOptions} /></div>
        </div>
      </div>

      <div className="table-container" style={{ marginTop: 20 }}>
        <div className="table-toolbar">
          <h3 className="card-title">Recent Trips</h3>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Trip #</th><th>Route</th><th>Vehicle</th><th>Driver</th><th>Status</th><th>Date</th>
              </tr>
            </thead>
            <tbody>
              {(data.recentTrips || []).map((trip) => (
                <tr key={trip.id}>
                  <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{trip.trip_number}</td>
                  <td>{trip.source} {'->'} {trip.destination}</td>
                  <td>{trip.vehicle_reg || '-'}</td>
                  <td>{trip.driver_name || '-'}</td>
                  <td><span className={`badge badge-dot ${STATUS_BADGES[trip.status]}`}>{trip.status}</span></td>
                  <td style={{ color: 'var(--text-secondary)' }}>{trip.created_at ? new Date(trip.created_at).toLocaleDateString() : '-'}</td>
                </tr>
              ))}
              {(!data.recentTrips || data.recentTrips.length === 0) && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>No trips yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

'use client';

import { Truck, Users, Map, Wrench, TrendingUp, CheckCircle, Clock } from 'lucide-react';

const KPI_CONFIG = [
  { label: 'Active Vehicles', key: 'onTripVehicles', icon: Truck, color: 'indigo', formatter: (value) => value || 0 },
  { label: 'Available Vehicles', key: 'availableVehicles', icon: CheckCircle, color: 'green', formatter: (value) => value || 0 },
  { label: 'Vehicles in Maintenance', key: 'inShopVehicles', icon: Wrench, color: 'amber', formatter: (value) => value || 0 },
  { label: 'Active Trips', key: 'activeTrips', icon: Map, color: 'blue', formatter: (value) => value || 0 },
  { label: 'Pending Trips', key: 'pendingTrips', icon: Clock, color: 'purple', formatter: (value) => value || 0 },
  { label: 'Drivers On Duty', key: 'onDutyDrivers', icon: Users, color: 'indigo', formatter: (value) => value || 0 },
  { label: 'Fleet Utilization', key: 'fleetUtilization', icon: TrendingUp, color: 'green', formatter: (value) => `${(value || 0).toFixed(1)}%` },
];

function getAccentColor(color) {
  if (color === 'indigo') return 'primary';
  if (color === 'green') return 'success';
  if (color === 'amber') return 'warning';
  if (color === 'blue') return 'info';
  return 'secondary';
}

export default function KPIGrid({ data }) {
  return (
    <div className="kpi-grid">
      {KPI_CONFIG.map((kpi, index) => {
        const Icon = kpi.icon;

        return (
          <div
            className={`kpi-card animate-slide-up stagger-${index + 1}`}
            key={kpi.label}
            style={{ '--kpi-color': `var(--accent-${getAccentColor(kpi.color)})` }}
          >
            <div className={`kpi-icon ${kpi.color}`}><Icon size={22} /></div>
            <div className="kpi-content">
              <div className="kpi-value">{kpi.formatter(data?.[kpi.key])}</div>
              <div className="kpi-label">{kpi.label}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

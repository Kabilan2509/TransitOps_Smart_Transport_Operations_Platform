'use client';

import Link from 'next/link';
import AppShell from '@/frontend/components/AppShell';
import { useDashboardData } from './useDashboardData';
import DashboardFilters from './components/DashboardFilters';
import KPIGrid from './components/KPIGrid';
import DashboardCharts from './components/DashboardCharts';
import RecentTripsTable from './components/RecentTripsTable';
import { ArrowRight, BarChart3, Fuel, ShieldCheck, Truck, Users, Wrench } from 'lucide-react';

const MODULES = [
  {
    href: '/vehicles',
    icon: Truck,
    title: 'Vehicle Registry',
    text: 'Manage registration, capacity, odometer, lifecycle status, and regional coverage.',
  },
  {
    href: '/drivers',
    icon: Users,
    title: 'Driver Management',
    text: 'Track license validity, contact details, safety scores, and assignment readiness.',
  },
  {
    href: '/trips',
    icon: ArrowRight,
    title: 'Trip Management',
    text: 'Dispatch available drivers and vehicles while enforcing capacity and compliance rules.',
  },
  {
    href: '/maintenance',
    icon: Wrench,
    title: 'Maintenance Workflow',
    text: 'Move vehicles into shop status and keep unavailable assets out of dispatch selection.',
  },
  {
    href: '/fuel-expenses',
    icon: Fuel,
    title: 'Fuel & Expenses',
    text: 'Capture fuel, tolls, and maintenance costs to build operational cost visibility.',
  },
  {
    href: '/reports',
    icon: BarChart3,
    title: 'Reports & Analytics',
    text: 'Review utilization, cost, fuel efficiency, and ROI with export-ready reporting.',
  },
];

const ROLE_CARDS = [
  { title: 'Fleet Manager', text: 'Oversees fleet assets, vehicle lifecycle, maintenance, and operating efficiency.' },
  { title: 'Driver', text: 'Creates trips, works with assigned assets, and monitors active delivery execution.' },
  { title: 'Safety Officer', text: 'Tracks license validity, safety scores, and dispatch compliance.' },
  { title: 'Financial Analyst', text: 'Reviews operating expenses, fuel consumption, maintenance costs, and profitability.' },
];

const BUSINESS_RULES = [
  'Retired or In Shop vehicles must never appear in dispatch selection.',
  'Drivers with expired licenses or Suspended status cannot be assigned to trips.',
  'Cargo weight must stay within the selected vehicle maximum load capacity.',
  'Dispatching or completing a trip automatically updates both vehicle and driver availability.',
];

export default function DashboardPage() {
  return <AppShell><DashboardContent /></AppShell>;
}

function DashboardContent() {
  const { data, loading, filters, setFilters } = useDashboardData();

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><p className="empty-state-title">Failed to load dashboard</p></div>;

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transport Command Dashboard</h1>
          <p className="page-subtitle">A centralized operating view for dispatch, compliance, maintenance, and cost control.</p>
        </div>
      </div>

      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <div className="dashboard-eyebrow">Smart Transport Operations Platform</div>
          <h2>Digitize the full fleet lifecycle from registration to ROI.</h2>
          <p>
            Track active vehicles, keep maintenance assets out of dispatch, enforce license and capacity rules,
            and monitor the operational health of your transport network from one dashboard.
          </p>
          <div className="dashboard-hero-tags">
            <span className="badge badge-info">RBAC</span>
            <span className="badge badge-success">Status automation</span>
            <span className="badge badge-warning">Maintenance controls</span>
            <span className="badge badge-purple">Analytics ready</span>
          </div>
        </div>
        <div className="dashboard-hero-metrics">
          <div className="hero-metric-card">
            <span>Fleet footprint</span>
            <strong>{data.totalVehicles || 0}</strong>
            <small>Total registered vehicles</small>
          </div>
          <div className="hero-metric-card">
            <span>Driver pool</span>
            <strong>{data.totalDrivers || 0}</strong>
            <small>Managed drivers in system</small>
          </div>
          <div className="hero-metric-card">
            <span>Completed trips</span>
            <strong>{data.completedTrips || 0}</strong>
            <small>Closed delivery runs</small>
          </div>
        </div>
      </section>

      <DashboardFilters
        filters={filters}
        filterOptions={data.filterOptions}
        onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
        onReset={() => setFilters({ vehicleType: '', vehicleStatus: '', region: '' })}
      />

      <KPIGrid data={data} />

      <section className="dashboard-section-grid">
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Core Operating Modules</h3>
              <p className="filter-panel-text">The platform is organized around the workflows required in the hackathon brief.</p>
            </div>
          </div>
          <div className="module-grid">
            {MODULES.map((module) => {
              const Icon = module.icon;
              return (
                <Link href={module.href} key={module.href} className="module-card">
                  <div className="module-card-icon"><Icon size={18} /></div>
                  <h4>{module.title}</h4>
                  <p>{module.text}</p>
                  <span className="module-card-link">Open module <ArrowRight size={14} /></span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Mandatory Business Rules</h3>
              <p className="filter-panel-text">These rules protect dispatch quality and keep the dashboard aligned to fleet operations logic.</p>
            </div>
          </div>
          <div className="rules-list">
            {BUSINESS_RULES.map((rule) => (
              <div className="rule-item" key={rule}>
                <ShieldCheck size={16} />
                <span>{rule}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <DashboardCharts data={data} />

      <section className="info-panel" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">Target Users</h3>
            <p className="filter-panel-text">Each role sees the same operational picture through a role-specific decision lens.</p>
          </div>
        </div>
        <div className="role-grid">
          {ROLE_CARDS.map((role) => (
            <div className="role-card" key={role.title}>
              <h4>{role.title}</h4>
              <p>{role.text}</p>
            </div>
          ))}
        </div>
      </section>

      <RecentTripsTable trips={data.recentTrips} />
    </div>
  );
}

'use client';

import Link from 'next/link';
import AppShell from '@/frontend/components/AppShell';
import { useAuth } from '@/frontend/contexts/AuthContext';
import { useDashboardData } from './useDashboardData';
import DashboardFilters from './components/DashboardFilters';
import KPIGrid from './components/KPIGrid';
import DashboardCharts from './components/DashboardCharts';
import RecentTripsTable from './components/RecentTripsTable';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BellRing,
  CalendarClock,
  CheckCircle2,
  FileClock,
  Gauge,
  MapPinned,
  SearchCheck,
  ShieldCheck,
  Siren,
  TimerReset,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';

const MODULES = [
  { href: '/vehicles', icon: Truck, title: 'Vehicle Registry', text: 'Manage registration, capacity, status, and documents.' },
  { href: '/drivers', icon: Users, title: 'Driver Management', text: 'Track license validity, safety score, and assignment readiness.' },
  { href: '/trips', icon: ArrowRight, title: 'Trip Management', text: 'Dispatch trips with load and compliance validation.' },
  { href: '/maintenance', icon: Wrench, title: 'Maintenance Workflow', text: 'Keep shop vehicles out of the dispatch pool.' },
  { href: '/reports', icon: BarChart3, title: 'Reports & Analytics', text: 'Review ROI, utilization, costs, and trip margin.' },
];

const ALERT_STYLES = {
  info: 'badge-info',
  warning: 'badge-warning',
  danger: 'badge-danger',
};

const TONE_CLASS = {
  success: 'badge-success',
  info: 'badge-info',
  warning: 'badge-warning',
  default: 'badge-default',
};

export default function DashboardPage() {
  return <AppShell><DashboardContent /></AppShell>;
}

function DashboardContent() {
  const { user } = useAuth();
  const { data, loading, filters, setFilters } = useDashboardData();
  const showAlerts = typeof window !== 'undefined'
    ? JSON.parse(window.localStorage.getItem('transitops-settings') || '{}').show_operational_alerts !== false
    : true;

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><p className="empty-state-title">Failed to load dashboard</p></div>;

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transport Command Dashboard</h1>
          <p className="page-subtitle">A centralized operating view for dispatch, compliance, maintenance, search, and cost control.</p>
        </div>
      </div>

      <section className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <div className="dashboard-eyebrow">Smart Transport Operations Platform</div>
          <h2>Digitize the full fleet lifecycle from registration to ROI.</h2>
          <p>
            Run dispatch from one operating surface, keep non-compliant assets out of allocation,
            monitor service blockers, and tell a strong business story for hackathon judges.
          </p>
          <div className="dashboard-hero-tags">
            <span className="badge badge-info">Global search</span>
            <span className="badge badge-success">Role-aware insights</span>
            <span className="badge badge-warning">Document expiry tracking</span>
            <span className="badge badge-purple">Profitability intelligence</span>
          </div>
        </div>
        <div className="dashboard-hero-metrics">
          <div className="hero-metric-card">
            <span>Dispatch readiness</span>
            <strong>{data.dispatchReadinessScore || 0}%</strong>
            <small>Based on available vehicles, compliant drivers, and blocker load</small>
          </div>
          <div className="hero-metric-card">
            <span>Fleet health</span>
            <strong>{data.fleetHealthScore || 0}%</strong>
            <small>Availability, compliance, and document posture combined</small>
          </div>
          <div className="hero-metric-card">
            <span>{data.roleFocus?.primaryMetric || 'Priority focus'}</span>
            <strong>{user?.role?.replaceAll('_', ' ') || 'operator'}</strong>
            <small>{data.roleFocus?.description}</small>
          </div>
        </div>
      </section>

      <section className="info-panel" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">{data.roleFocus?.title || 'Role focus'}</h3>
            <p className="filter-panel-text">{data.roleFocus?.description}</p>
          </div>
          <span className="badge badge-info">{user?.role}</span>
        </div>
        <div className="module-grid">
          {(data.quickActions || []).map((action) => (
            <Link href={action.href} key={action.label} className="module-card">
              <div className="module-card-icon"><SearchCheck size={18} /></div>
              <h4>{action.label}</h4>
              <p>{action.description}</p>
              <span className="module-card-link">Open workflow <ArrowRight size={14} /></span>
            </Link>
          ))}
        </div>
      </section>

      <DashboardFilters
        filters={filters}
        filterOptions={data.filterOptions}
        onChange={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
        onReset={() => setFilters({ vehicleType: '', vehicleStatus: '', region: '' })}
      />

      <KPIGrid data={data} />

      {showAlerts && (
        <section className="dashboard-section-grid">
          <div className="info-panel">
            <div className="card-header">
              <div>
                <h3 className="card-title">Action Required</h3>
                <p className="filter-panel-text">Operational exceptions that need attention before the next dispatch cycle.</p>
              </div>
            </div>
            <div className="action-list">
              {(data.actionItems || []).map((item) => (
                <div className="action-card" key={item.title}>
                  <div className="action-card-head">
                    <div className="action-card-title">
                      <AlertTriangle size={16} />
                      <span>{item.title}</span>
                    </div>
                    <span className={`badge ${ALERT_STYLES[item.severity] || 'badge-default'}`}>{item.severity}</span>
                  </div>
                  <p className="action-card-text">{item.description}</p>
                  <div className="action-card-items">
                    {(item.items || []).slice(0, 3).map((detail) => (
                      <span key={detail} className="action-card-item">{detail}</span>
                    ))}
                  </div>
                </div>
              ))}
              {(!data.actionItems || data.actionItems.length === 0) && (
                <div className="rule-item">
                  <ShieldCheck size={16} />
                  <span>No urgent dispatch, compliance, or maintenance blockers detected.</span>
                </div>
              )}
            </div>
          </div>

          <div className="info-panel">
            <div className="card-header">
              <div>
                <h3 className="card-title">Top Insight</h3>
                <p className="filter-panel-text">A quick business story that makes the dashboard feel decision-ready.</p>
              </div>
            </div>
            <div className="insight-card">
              <div className="dashboard-eyebrow">Operational insight</div>
              <h4>{data.operationalInsight?.title || 'No insight available yet'}</h4>
              <p>{data.operationalInsight?.description || 'Add more trip, fuel, and maintenance data to unlock stronger patterns.'}</p>
            </div>
          </div>
        </section>
      )}

      <section className="dashboard-section-grid">
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Compliance Center</h3>
              <p className="filter-panel-text">A live compliance snapshot for driver readiness and vehicle documentation.</p>
            </div>
          </div>
          <div className="module-grid">
            <MetricTile icon={ShieldCheck} title="Compliant drivers" value={data.complianceCenter?.compliantDrivers} note="Available and license-valid" />
            <MetricTile icon={Siren} title="Drivers at risk" value={data.complianceCenter?.expiredOrExpiringDrivers} note="Expired or expiring in 30 days" />
            <MetricTile icon={BellRing} title="Suspended drivers" value={data.complianceCenter?.suspendedDrivers} note="Excluded from trip assignment" />
            <MetricTile icon={FileClock} title="Expiring documents" value={data.complianceCenter?.expiringVehicleDocuments} note="Vehicle paperwork within 45 days" />
          </div>
        </div>

        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Reminder Scheduler</h3>
              <p className="filter-panel-text">License reminders and compliance follow-up status.</p>
            </div>
          </div>
          <div className="action-list">
            <div className="action-card">
              <div className="action-card-head">
                <div className="action-card-title"><TimerReset size={16} /><span>Auto window</span></div>
                <span className="badge badge-info">{data.reminderScheduler?.autoWindow}</span>
              </div>
              <p className="action-card-text">
                Last run: {data.reminderScheduler?.lastRunAt ? new Date(data.reminderScheduler.lastRunAt).toLocaleString() : 'No reminders sent yet'}
              </p>
              <div className="action-card-items">
                <span className="action-card-item">{data.reminderScheduler?.sentCount || 0} reminders logged</span>
                <span className="action-card-item">{data.reminderScheduler?.pendingComplianceReviews || 0} reviews pending</span>
              </div>
            </div>
            {(data.reminderSchedule || []).slice(0, 4).map((item) => (
              <div className="rule-item" key={item.id}>
                <BellRing size={16} />
                <span>{item.driver_name} • {item.recipient_email} • {item.status}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <DashboardCharts data={data} />

      <section className="dashboard-section-grid">
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Regional Analytics</h3>
              <p className="filter-panel-text">Where fleet footprint, revenue, and utilization are concentrated.</p>
            </div>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Region</th>
                  <th>Vehicles</th>
                  <th>Trips</th>
                  <th>Revenue</th>
                  <th>Utilization</th>
                </tr>
              </thead>
              <tbody>
                {(data.regionAnalytics || []).map((region) => (
                  <tr key={region.region}>
                    <td style={{ fontWeight: 600 }}>{region.region || 'Unassigned'}</td>
                    <td>{region.vehicle_count}</td>
                    <td>{region.trip_count}</td>
                    <td>Rs {Number(region.revenue || 0).toLocaleString('en-IN')}</td>
                    <td>{Number(region.utilization || 0).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Trip Profitability</h3>
              <p className="filter-panel-text">Recent completed trips ranked by realized margin.</p>
            </div>
          </div>
          <div className="action-list">
            {(data.tripProfitability || []).slice(0, 4).map((trip) => (
              <div className="action-card" key={trip.id}>
                <div className="action-card-head">
                  <div className="action-card-title">
                    <Gauge size={16} />
                    <span>{trip.trip_number}</span>
                  </div>
                  <span className={`badge ${trip.margin >= 0 ? 'badge-success' : 'badge-danger'}`}>
                    {trip.margin >= 0 ? 'Profitable' : 'Negative'}
                  </span>
                </div>
                <p className="action-card-text">{trip.source} to {trip.destination} • {trip.driver_name}</p>
                <div className="action-card-items">
                  <span className="action-card-item">Margin Rs {Number(trip.margin || 0).toLocaleString('en-IN')}</span>
                  <span className="action-card-item">{Number(trip.margin_pct || 0).toFixed(1)}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="dashboard-section-grid">
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Risk & Performance</h3>
              <p className="filter-panel-text">Top risk vehicles and best-performing drivers in one glance.</p>
            </div>
          </div>
          <div className="split-panel">
            <div>
              <div className="split-panel-title">Top risk vehicles</div>
              <div className="action-list compact-list">
                {(data.topRiskVehicles || []).map((vehicle) => (
                  <div className="rule-item" key={vehicle.id}>
                    <AlertTriangle size={16} />
                    <span>{vehicle.registration_number} • risk {vehicle.riskScore}% • {vehicle.reason}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="split-panel-title">Top performer drivers</div>
              <div className="action-list compact-list">
                {(data.topPerformerDrivers || []).map((driver) => (
                  <div className="rule-item" key={driver.id}>
                    <CheckCircle2 size={16} />
                    <span>{driver.name} • safety {driver.safety_score} • {driver.total_trips} trips</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Document Expiry Tracker</h3>
              <p className="filter-panel-text">Vehicle documents that need renewal planning.</p>
            </div>
          </div>
          <div className="action-list">
            {(data.documentExpiry || []).slice(0, 5).map((doc) => (
              <div className="action-card" key={doc.id}>
                <div className="action-card-head">
                  <div className="action-card-title"><FileClock size={16} /><span>{doc.registration_number}</span></div>
                  <span className={`badge ${doc.days_until_expiry < 0 ? 'badge-danger' : 'badge-warning'}`}>
                    {doc.days_until_expiry < 0 ? 'Expired' : `${doc.days_until_expiry}d left`}
                  </span>
                </div>
                <p className="action-card-text">{doc.document_type} • {doc.document_name}</p>
              </div>
            ))}
            {(!data.documentExpiry || data.documentExpiry.length === 0) && (
              <div className="rule-item">
                <ShieldCheck size={16} />
                <span>No document expiries inside the active watch window.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="dashboard-section-grid">
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Service Calendar</h3>
              <p className="filter-panel-text">Upcoming and in-progress maintenance workflow markers.</p>
            </div>
          </div>
          <div className="timeline">
            {(data.serviceCalendar || []).map((item) => (
              <div className="timeline-item" key={item.id}>
                <div className="timeline-dot"></div>
                <div className="timeline-content">
                  <div className="timeline-title">{item.registration_number} • {item.type}</div>
                  <div className="timeline-time">{item.status} • {new Date(item.scheduled_for).toLocaleString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Timeline & Audit Feed</h3>
              <p className="filter-panel-text">Recent operational events and judge-friendly change visibility.</p>
            </div>
          </div>
          <div className="action-list">
            {(data.activityTimeline || []).slice(0, 5).map((entry) => (
              <div className="action-card" key={entry.id}>
                <div className="action-card-head">
                  <div className="action-card-title"><MapPinned size={16} /><span>{entry.title}</span></div>
                  <span className={`badge ${TONE_CLASS[entry.tone] || 'badge-default'}`}>{entry.category}</span>
                </div>
                <p className="action-card-text">{entry.detail}</p>
              </div>
            ))}
            {(data.auditFeed || []).slice(0, 3).map((entry) => (
              <div className="rule-item" key={entry.id}>
                <CalendarClock size={16} />
                <span>{entry.type} • {entry.message}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="dashboard-section-grid">
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Core Operating Modules</h3>
              <p className="filter-panel-text">The platform remains organized around the workflows required in the hackathon brief.</p>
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
              <p className="filter-panel-text">These rules protect dispatch quality and keep the app aligned to transport operations logic.</p>
            </div>
          </div>
          <div className="rules-list">
            {[
              'Retired or In Shop vehicles must never appear in dispatch selection.',
              'Drivers with expired licenses or Suspended status cannot be assigned to trips.',
              'Cargo weight must stay within the selected vehicle maximum load capacity.',
              'Dispatching or completing a trip automatically updates both vehicle and driver availability.',
            ].map((rule) => (
              <div className="rule-item" key={rule}>
                <ShieldCheck size={16} />
                <span>{rule}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <RecentTripsTable trips={data.recentTrips} />
    </div>
  );
}

function MetricTile({ icon: Icon, title, value, note }) {
  return (
    <div className="metric-tile">
      <div className="metric-tile-icon"><Icon size={18} /></div>
      <strong>{value || 0}</strong>
      <span>{title}</span>
      <small>{note}</small>
    </div>
  );
}

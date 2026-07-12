'use client';

import { useEffect, useState } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useApi } from '@/frontend/contexts/AuthContext';
import { BarChart3, Download, IndianRupee, TrendingUp, Truck } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function ReportsPage() {
  return <AppShell><ReportsContent /></AppShell>;
}

function ReportsContent() {
  const { apiFetch } = useApi();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch('/api/reports');
        const json = await res.json();
        setData(json);
      } catch (error) {
        console.error(error);
      }
      setLoading(false);
    })();
  }, [apiFetch]);

  const downloadCSV = (rows, headers, filename) => {
    const csv = [headers.join(','), ...rows.map((row) => headers.map((header) => `"${row[header] ?? ''}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><p className="empty-state-title">Failed to load reports</p></div>;

  const fuelEff = data.fuelEfficiency || [];
  const opCosts = data.operationalCosts || [];
  const roi = data.vehicleROI || [];
  const monthlyTrips = data.monthlyTrips || [];
  const profitability = data.tripProfitability || [];
  const regions = data.regionAnalytics || [];

  const simpleBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { grid: { color: 'rgba(148,163,184,0.08)' } },
      x: { grid: { display: false } },
    },
  };

  const stackedOptions = {
    ...simpleBarOptions,
    plugins: { legend: { position: 'top' } },
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, grid: { color: 'rgba(148,163,184,0.08)' } },
    },
  };

  const fuelChartData = {
    labels: fuelEff.map((row) => row.vehicle),
    datasets: [{ label: 'Fuel Efficiency', data: fuelEff.map((row) => row.efficiency || 0), backgroundColor: 'rgba(94, 92, 230, 0.72)', borderRadius: 8 }],
  };

  const costChartData = {
    labels: opCosts.map((row) => row.vehicle),
    datasets: [
      { label: 'Fuel Cost', data: opCosts.map((row) => row.fuelCost || 0), backgroundColor: 'rgba(76, 159, 254, 0.74)', borderRadius: 6 },
      { label: 'Maintenance Cost', data: opCosts.map((row) => row.maintCost || 0), backgroundColor: 'rgba(245, 159, 0, 0.72)', borderRadius: 6 },
    ],
  };

  const roiChartData = {
    labels: roi.map((row) => row.vehicle),
    datasets: [{ label: 'ROI', data: roi.map((row) => row.roi || 0), backgroundColor: roi.map((row) => row.roi >= 0 ? 'rgba(34,160,107,0.74)' : 'rgba(239,107,87,0.74)'), borderRadius: 8 }],
  };

  const regionChartData = {
    labels: regions.map((row) => row.region || 'Unassigned'),
    datasets: [{ label: 'Revenue', data: regions.map((row) => row.revenue || 0), backgroundColor: 'rgba(20, 184, 166, 0.74)', borderRadius: 8 }],
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-subtitle">Use these views for judges, operations reviews, and financial storytelling.</p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-secondary"
            onClick={() => downloadCSV(
              profitability.map((trip) => ({ Trip: trip.trip_number, Revenue: trip.revenue, Cost: trip.totalCost, Profit: trip.profit })),
              ['Trip', 'Revenue', 'Cost', 'Profit'],
              'trip-profitability.csv'
            )}
          >
            <Download size={16} /> CSV
          </button>
        </div>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 24 }}>
        <SummaryCard icon={TrendingUp} title="Fleet Utilization" value={`${(data.fleetUtilization || 0).toFixed(1)}%`} color="green" />
        <SummaryCard icon={Truck} title="Vehicles with Efficiency Data" value={fuelEff.length} color="indigo" />
        <SummaryCard icon={BarChart3} title="Completed Trips Logged" value={profitability.length} color="purple" />
        <SummaryCard icon={IndianRupee} title="Positive Margin Trips" value={profitability.filter((trip) => trip.profit >= 0).length} color="amber" />
      </div>

      <div className="charts-grid">
        <ReportChart title="Fuel Efficiency (km/L)" data={fuelChartData} options={simpleBarOptions} hasData={fuelEff.length > 0} />
        <ReportChart title="Operational Costs" data={costChartData} options={stackedOptions} hasData={opCosts.length > 0} />
        <ReportChart title="Vehicle ROI (%)" data={roiChartData} options={simpleBarOptions} hasData={roi.length > 0} />
        <ReportChart title="Revenue by Region" data={regionChartData} options={simpleBarOptions} hasData={regions.length > 0} />
      </div>

      <div className="dashboard-section-grid" style={{ marginTop: 24 }}>
        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Trip Profitability</h3>
              <p className="filter-panel-text">Every completed trip with realized revenue, cost, and profit.</p>
            </div>
          </div>
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Trip</th>
                  <th>Vehicle</th>
                  <th>Revenue</th>
                  <th>Total Cost</th>
                  <th>Profit</th>
                  <th>Margin %</th>
                </tr>
              </thead>
              <tbody>
                {profitability.map((trip) => (
                  <tr key={trip.id}>
                    <td style={{ fontWeight: 600 }}>{trip.trip_number}</td>
                    <td>{trip.registration_number}</td>
                    <td>Rs {Number(trip.revenue || 0).toLocaleString('en-IN')}</td>
                    <td>Rs {Number(trip.totalCost || 0).toLocaleString('en-IN')}</td>
                    <td style={{ color: trip.profit >= 0 ? 'var(--accent-success)' : 'var(--accent-danger)', fontWeight: 700 }}>
                      Rs {Number(trip.profit || 0).toLocaleString('en-IN')}
                    </td>
                    <td>{Number(trip.marginPct || 0).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="info-panel">
          <div className="card-header">
            <div>
              <h3 className="card-title">Regional Operations</h3>
              <p className="filter-panel-text">Compare vehicle depth, trip volume, revenue, and utilization by region.</p>
            </div>
          </div>
          <div className="action-list">
            {regions.map((region) => (
              <div className="action-card" key={region.region}>
                <div className="action-card-head">
                  <div className="action-card-title"><Truck size={16} /><span>{region.region || 'Unassigned'}</span></div>
                  <span className="badge badge-info">{Number(region.utilization || 0).toFixed(1)}%</span>
                </div>
                <p className="action-card-text">{region.vehicleCount} vehicles • {region.tripCount} trips</p>
                <div className="action-card-items">
                  <span className="action-card-item">Revenue Rs {Number(region.revenue || 0).toLocaleString('en-IN')}</span>
                  <span className="action-card-item">Maintenance Rs {Number(region.maintenanceCost || 0).toLocaleString('en-IN')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="table-container" style={{ marginTop: 24 }}>
        <div className="table-toolbar"><h3 className="card-title">Monthly Trip Volume</h3></div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Trips</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {monthlyTrips.map((month) => (
                <tr key={month.month}>
                  <td style={{ fontWeight: 600 }}>{month.month}</td>
                  <td>{month.count}</td>
                  <td>Rs {Number(month.revenue || 0).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ icon: Icon, title, value, color }) {
  return (
    <div className="kpi-card">
      <div className={`kpi-icon ${color}`}><Icon size={22} /></div>
      <div className="kpi-content">
        <div className="kpi-value">{value}</div>
        <div className="kpi-label">{title}</div>
      </div>
    </div>
  );
}

function ReportChart({ title, data, options, hasData }) {
  return (
    <div className="chart-container">
      <h3 className="chart-title">{title}</h3>
      <div className="chart-wrapper">
        {hasData ? <Bar data={data} options={options} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 90 }}>No data</p>}
      </div>
    </div>
  );
}

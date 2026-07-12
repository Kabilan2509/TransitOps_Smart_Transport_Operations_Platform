'use client';

import { useState, useEffect } from 'react';
import AppShell from '@/app/components/AppShell';
import { useApi } from '@/app/contexts/AuthContext';
import { BarChart } from '@/app/components/Charts';
import ExportButtons from '@/app/components/ExportButtons';
import DataTable from '@/app/components/DataTable';
import { BarChart3, TrendingUp, Truck } from 'lucide-react';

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
      } catch (e) { 
        console.error(e); 
      }
      setLoading(false);
    })();
  }, [apiFetch]);

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><p className="empty-state-title">Failed to load reports</p></div>;

  const fuelEff = data.fuelEfficiency || [];
  const opCosts = data.operationalCosts || [];
  const vROI = data.vehicleROI || [];
  const monthlyTrips = data.monthlyTrips || [];

  // Fuel Efficiency Chart
  const fuelChartData = {
    labels: fuelEff.map(v => v.vehicle || v.registration_number || '').map(n => n.length > 15 ? n.slice(0, 15) + '…' : n),
    datasets: [{
      label: 'Fuel Efficiency (km/L)',
      data: fuelEff.map(v => v.efficiency || 0),
      backgroundColor: 'rgba(99,102,241,0.7)',
      borderRadius: 6,
    }],
  };

  // Operational Costs Chart (stacked)
  const opChartData = {
    labels: opCosts.map(v => v.vehicle || v.registration_number || '').map(n => n.length > 15 ? n.slice(0, 15) + '…' : n),
    datasets: [
      { label: 'Fuel Cost', data: opCosts.map(v => v.fuelCost || 0), backgroundColor: 'rgba(59,130,246,0.7)', borderRadius: 4 },
      { label: 'Maintenance Cost', data: opCosts.map(v => v.maintCost || 0), backgroundColor: 'rgba(245,158,11,0.7)', borderRadius: 4 },
    ],
  };

  // Monthly Trips Chart
  const monthlyChartData = {
    labels: monthlyTrips.map(m => m.month),
    datasets: [{
      label: 'Trips Count',
      data: monthlyTrips.map(m => m.count || 0),
      backgroundColor: 'rgba(16,185,129,0.7)',
      borderRadius: 6,
    }],
  };

  // ROI Chart
  const roiChartData = {
    labels: vROI.map(v => v.vehicle || v.registration_number || '').map(n => n.length > 15 ? n.slice(0, 15) + '…' : n),
    datasets: [{
      label: 'ROI (%)',
      data: vROI.map(v => v.roi || 0),
      backgroundColor: vROI.map(v => (v.roi || 0) >= 0 ? 'rgba(16,185,129,0.7)' : 'rgba(239,68,68,0.7)'),
      borderRadius: 6,
    }],
  };

  // PDF Export datasets preparation
  const pdfFuelHeaders = [['Vehicle', 'Total Distance (km)', 'Total Fuel (L)', 'Efficiency (km/L)']];
  const pdfFuelBody = fuelEff.map(v => [
    v.vehicle || v.registration_number, 
    v.totalDistance?.toFixed(0), 
    v.totalFuel?.toFixed(1), 
    v.efficiency?.toFixed(2)
  ]);

  const pdfRoiHeaders = [['Vehicle', 'Revenue (₹)', 'Fuel Cost (₹)', 'Maint Cost (₹)', 'Acq Cost (₹)', 'ROI (%)']];
  const pdfRoiBody = vROI.map(v => [
    v.vehicle || v.registration_number, 
    v.revenue?.toFixed(0), 
    v.fuelCost?.toFixed(0), 
    v.maintCost?.toFixed(0), 
    v.acquisitionCost?.toFixed(0), 
    v.roi?.toFixed(2)
  ]);

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-subtitle">Operational insights and vehicle fleet return-on-investment (ROI)</p>
        </div>
      </div>

      {/* KPI Summary Banner */}
      <div className="kpi-grid" style={{ marginBottom: 24 }}>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--accent-success)' }}>
          <div className="kpi-icon green"><TrendingUp size={22} /></div>
          <div className="kpi-content">
            <div className="kpi-value">{(data.fleetUtilization || 0).toFixed(1)}%</div>
            <div className="kpi-label">Fleet Utilization</div>
          </div>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--accent-primary)' }}>
          <div className="kpi-icon indigo"><Truck size={22} /></div>
          <div className="kpi-content">
            <div className="kpi-value">{fuelEff.length}</div>
            <div className="kpi-label">Vehicles with Trip Logs</div>
          </div>
        </div>
        <div className="kpi-card" style={{ '--kpi-color': 'var(--accent-secondary)' }}>
          <div className="kpi-icon purple"><BarChart3 size={22} /></div>
          <div className="kpi-content">
            <div className="kpi-value">{monthlyTrips.reduce((s, m) => s + (m.count || 0), 0)}</div>
            <div className="kpi-label">Total Completed Trips</div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="charts-grid">
        <div className="chart-container">
          <h3 className="chart-title">Fuel Efficiency (km/L)</h3>
          <div className="chart-wrapper">
            {fuelEff.length ? <BarChart data={fuelChartData} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No trip fuel logs found</p>}
          </div>
        </div>
        <div className="chart-container">
          <h3 className="chart-title">Operational Costs Breakdown</h3>
          <div className="chart-wrapper">
            {opCosts.length ? <BarChart data={opChartData} stacked={true} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No cost logs found</p>}
          </div>
        </div>
        <div className="chart-container">
          <h3 className="chart-title">Monthly Completed Trips</h3>
          <div className="chart-wrapper">
            {monthlyTrips.length ? <BarChart data={monthlyChartData} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No trips found</p>}
          </div>
        </div>
        <div className="chart-container">
          <h3 className="chart-title">Vehicle ROI (%)</h3>
          <div className="chart-wrapper">
            {vROI.length ? <BarChart data={roiChartData} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No ROI data available</p>}
          </div>
        </div>
      </div>

      {/* Fuel Efficiency Details Table */}
      <div style={{ marginTop: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 className="card-title" style={{ margin: 0 }}>Fuel Efficiency Details</h3>
          <ExportButtons 
            data={fuelEff.map(v => ({ Vehicle: v.vehicle, TotalDistance: v.totalDistance, TotalFuel: v.totalFuel, Efficiency: v.efficiency?.toFixed(2) }))}
            headers={['Vehicle', 'TotalDistance', 'TotalFuel', 'Efficiency']}
            pdfTitle="Fuel Efficiency Report"
            pdfHeaders={pdfFuelHeaders}
            pdfBody={pdfFuelBody}
            filename="fuel-efficiency"
          />
        </div>
        <DataTable
          headers={[
            { key: 'vehicle', label: 'Vehicle', sortable: true },
            { key: 'totalDistance', label: 'Total Distance (km)', sortable: true },
            { key: 'totalFuel', label: 'Total Fuel (L)', sortable: true },
            { key: 'efficiency', label: 'Efficiency (km/L)', sortable: true },
          ]}
          data={fuelEff}
          renderRow={(v, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 500 }}>{v.vehicle || v.registration_number}</td>
              <td>{(v.totalDistance || 0).toFixed(0)} km</td>
              <td>{(v.totalFuel || 0).toFixed(1)} L</td>
              <td>
                <span style={{ color: 'var(--accent-success)', fontWeight: 600 }}>{(v.efficiency || 0).toFixed(2)} km/L</span>
              </td>
            </tr>
          )}
          itemsPerPage={5}
        />
      </div>

      {/* Vehicle ROI Analysis Table */}
      <div style={{ marginTop: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 className="card-title" style={{ margin: 0 }}>Vehicle ROI Analysis</h3>
          <ExportButtons 
            data={vROI.map(v => ({ Vehicle: v.vehicle, Revenue: v.revenue, FuelCost: v.fuelCost, MaintCost: v.maintCost, Acquisition: v.acquisitionCost, ROI: v.roi?.toFixed(2) }))}
            headers={['Vehicle', 'Revenue', 'FuelCost', 'MaintCost', 'Acquisition', 'ROI']}
            pdfTitle="Vehicle ROI Analysis"
            pdfHeaders={pdfRoiHeaders}
            pdfBody={pdfRoiBody}
            filename="vehicle-roi"
          />
        </div>
        <DataTable
          headers={[
            { key: 'vehicle', label: 'Vehicle', sortable: true },
            { key: 'revenue', label: 'Revenue (₹)', sortable: true },
            { key: 'fuelCost', label: 'Fuel Cost (₹)', sortable: true },
            { key: 'maintCost', label: 'Maintenance (₹)', sortable: true },
            { key: 'acquisitionCost', label: 'Acquisition (₹)', sortable: true },
            { key: 'roi', label: 'ROI (%)', sortable: true },
          ]}
          data={vROI}
          renderRow={(v, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 500 }}>{v.vehicle || v.registration_number}</td>
              <td>₹{(v.revenue || 0).toLocaleString('en-IN')}</td>
              <td>₹{(v.fuelCost || 0).toLocaleString('en-IN')}</td>
              <td>₹{(v.maintCost || 0).toLocaleString('en-IN')}</td>
              <td>₹{(v.acquisitionCost || 0).toLocaleString('en-IN')}</td>
              <td>
                <span style={{ color: (v.roi || 0) >= 0 ? 'var(--accent-success)' : 'var(--accent-danger)', fontWeight: 700 }}>
                  {(v.roi || 0).toFixed(2)}%
                </span>
              </td>
            </tr>
          )}
          itemsPerPage={5}
        />
      </div>
    </div>
  );
}

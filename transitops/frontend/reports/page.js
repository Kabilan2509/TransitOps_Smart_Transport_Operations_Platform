'use client';

import { useState, useEffect } from 'react';
import AppShell from '@/frontend/components/AppShell';
import { useApi } from '@/frontend/contexts/AuthContext';
import { BarChart3, Download, TrendingUp, Truck } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);
if (typeof window !== 'undefined') {
  ChartJS.defaults.color = '#94a3b8';
  ChartJS.defaults.borderColor = 'rgba(148,163,184,0.1)';
}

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
      } catch (e) { console.error(e); }
      setLoading(false);
    })();
  }, []);

  const downloadCSV = (rows, headers, filename) => {
    const csv = [headers.join(','), ...rows.map(r => headers.map(h => `"${r[h] ?? ''}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = async () => {
    const jsPDF = (await import('jspdf')).default;
    await import('jspdf-autotable');
    const doc = new jsPDF();
    doc.setFontSize(20);
    doc.setTextColor(99, 102, 241);
    doc.text('TransitOps Report', 14, 22);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30);

    // Fuel Efficiency table
    if (data?.fuelEfficiency?.length) {
      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text('Fuel Efficiency', 14, 42);
      doc.autoTable({
        startY: 46,
        head: [['Vehicle', 'Total Distance (km)', 'Total Fuel (L)', 'Efficiency (km/L)']],
        body: data.fuelEfficiency.map(v => [v.vehicle || v.name_model, v.totalDistance?.toFixed(0), v.totalFuel?.toFixed(1), v.efficiency?.toFixed(2)]),
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
      });
    }

    // Vehicle ROI table
    if (data?.vehicleROI?.length) {
      doc.setFontSize(14);
      doc.text('Vehicle ROI', 14, doc.lastAutoTable?.finalY + 14 || 100);
      doc.autoTable({
        startY: (doc.lastAutoTable?.finalY || 96) + 18,
        head: [['Vehicle', 'Revenue (₹)', 'Fuel Cost (₹)', 'Maint Cost (₹)', 'Acq Cost (₹)', 'ROI (%)']],
        body: data.vehicleROI.map(v => [v.vehicle || v.name_model, v.revenue?.toFixed(0), v.fuelCost?.toFixed(0), v.maintCost?.toFixed(0), v.acquisitionCost?.toFixed(0), v.roi?.toFixed(2)]),
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
      });
    }

    doc.save('transitops-report.pdf');
  };

  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><p className="empty-state-title">Failed to load reports</p></div>;

  const fuelEff = data.fuelEfficiency || [];
  const opCosts = data.operationalCosts || [];
  const vROI = data.vehicleROI || [];
  const monthlyTrips = data.monthlyTrips || [];

  // Fuel Efficiency Chart
  const fuelChartData = {
    labels: fuelEff.map(v => v.vehicle || v.name_model || '').map(n => n.length > 15 ? n.slice(0, 15) + '…' : n),
    datasets: [{
      label: 'Fuel Efficiency (km/L)',
      data: fuelEff.map(v => v.efficiency || 0),
      backgroundColor: 'rgba(99,102,241,0.7)',
      borderRadius: 6,
    }],
  };

  // Operational Costs Chart (stacked)
  const opChartData = {
    labels: opCosts.map(v => v.vehicle || v.name_model || '').map(n => n.length > 15 ? n.slice(0, 15) + '…' : n),
    datasets: [
      { label: 'Fuel Cost', data: opCosts.map(v => v.fuelCost || 0), backgroundColor: 'rgba(59,130,246,0.7)', borderRadius: 4 },
      { label: 'Maintenance Cost', data: opCosts.map(v => v.maintCost || 0), backgroundColor: 'rgba(245,158,11,0.7)', borderRadius: 4 },
    ],
  };

  // Monthly Trips Chart
  const monthlyChartData = {
    labels: monthlyTrips.map(m => m.month),
    datasets: [{
      label: 'Trips',
      data: monthlyTrips.map(m => m.count || m.trips || 0),
      backgroundColor: 'rgba(16,185,129,0.7)',
      borderRadius: 6,
    }],
  };

  // ROI Chart
  const roiChartData = {
    labels: vROI.map(v => v.vehicle || v.name_model || '').map(n => n.length > 15 ? n.slice(0, 15) + '…' : n),
    datasets: [{
      label: 'ROI (%)',
      data: vROI.map(v => v.roi || 0),
      backgroundColor: vROI.map(v => (v.roi || 0) >= 0 ? 'rgba(16,185,129,0.7)' : 'rgba(239,68,68,0.7)'),
      borderRadius: 6,
    }],
  };

  const barOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid: { color: 'rgba(148,163,184,0.08)' } }, x: { grid: { display: false } } } };
  const stackedOptions = { ...barOptions, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 16, font: { size: 12 } } } }, scales: { ...barOptions.scales, x: { ...barOptions.scales.x, stacked: true }, y: { ...barOptions.scales.y, stacked: true } } };

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-subtitle">Operational insights and fleet performance</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-secondary" onClick={() => {
            const allData = [...fuelEff.map(v => ({ Vehicle: v.vehicle, TotalDistance: v.totalDistance, TotalFuel: v.totalFuel, Efficiency: v.efficiency?.toFixed(2) }))];
            downloadCSV(allData, ['Vehicle', 'TotalDistance', 'TotalFuel', 'Efficiency'], 'fuel-efficiency.csv');
          }}><Download size={16} /> CSV</button>
          <button className="btn btn-primary" onClick={exportPDF}><Download size={16} /> PDF</button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="kpi-grid" style={{ marginBottom: 24 }}>
        <div className="kpi-card">
          <div className="kpi-icon green"><TrendingUp size={22} /></div>
          <div className="kpi-content">
            <div className="kpi-value">{(data.fleetUtilization || 0).toFixed(1)}%</div>
            <div className="kpi-label">Fleet Utilization</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon indigo"><Truck size={22} /></div>
          <div className="kpi-content">
            <div className="kpi-value">{fuelEff.length}</div>
            <div className="kpi-label">Vehicles with Data</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon purple"><BarChart3 size={22} /></div>
          <div className="kpi-content">
            <div className="kpi-value">{monthlyTrips.reduce((s, m) => s + (m.count || m.trips || 0), 0)}</div>
            <div className="kpi-label">Total Trips</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="charts-grid">
        <div className="chart-container">
          <h3 className="chart-title">Fuel Efficiency (km/L)</h3>
          <div className="chart-wrapper">{fuelEff.length ? <Bar data={fuelChartData} options={barOptions} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No data</p>}</div>
        </div>
        <div className="chart-container">
          <h3 className="chart-title">Operational Costs</h3>
          <div className="chart-wrapper">{opCosts.length ? <Bar data={opChartData} options={stackedOptions} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No data</p>}</div>
        </div>
        <div className="chart-container">
          <h3 className="chart-title">Monthly Trips</h3>
          <div className="chart-wrapper">{monthlyTrips.length ? <Bar data={monthlyChartData} options={barOptions} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No data</p>}</div>
        </div>
        <div className="chart-container">
          <h3 className="chart-title">Vehicle ROI (%)</h3>
          <div className="chart-wrapper">{vROI.length ? <Bar data={roiChartData} options={barOptions} /> : <p style={{ textAlign: 'center', color: 'var(--text-muted)', paddingTop: 80 }}>No data</p>}</div>
        </div>
      </div>

      {/* Fuel Efficiency Table */}
      <div className="table-container" style={{ marginTop: 24 }}>
        <div className="table-toolbar"><h3 className="card-title">Fuel Efficiency Details</h3></div>
        <div className="table-responsive">
          <table className="data-table">
            <thead><tr><th>Vehicle</th><th>Total Distance (km)</th><th>Total Fuel (L)</th><th>Efficiency (km/L)</th></tr></thead>
            <tbody>
              {fuelEff.map((v, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 500 }}>{v.vehicle || v.name_model}</td>
                  <td>{(v.totalDistance || 0).toFixed(0)}</td>
                  <td>{(v.totalFuel || 0).toFixed(1)}</td>
                  <td><span style={{ color: 'var(--accent-success)', fontWeight: 600 }}>{(v.efficiency || 0).toFixed(2)} km/L</span></td>
                </tr>
              ))}
              {fuelEff.length === 0 && <tr><td colSpan={4} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>No fuel data available</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* Vehicle ROI Table */}
      <div className="table-container" style={{ marginTop: 20 }}>
        <div className="table-toolbar"><h3 className="card-title">Vehicle ROI Analysis</h3></div>
        <div className="table-responsive">
          <table className="data-table">
            <thead><tr><th>Vehicle</th><th>Revenue (₹)</th><th>Fuel Cost (₹)</th><th>Maintenance (₹)</th><th>Acquisition (₹)</th><th>ROI (%)</th></tr></thead>
            <tbody>
              {vROI.map((v, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 500 }}>{v.vehicle || v.name_model}</td>
                  <td>₹{(v.revenue || 0).toLocaleString('en-IN')}</td>
                  <td>₹{(v.fuelCost || 0).toLocaleString('en-IN')}</td>
                  <td>₹{(v.maintCost || 0).toLocaleString('en-IN')}</td>
                  <td>₹{(v.acquisitionCost || 0).toLocaleString('en-IN')}</td>
                  <td><span style={{ color: (v.roi || 0) >= 0 ? 'var(--accent-success)' : 'var(--accent-danger)', fontWeight: 700 }}>{(v.roi || 0).toFixed(2)}%</span></td>
                </tr>
              ))}
              {vROI.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30, color: 'var(--text-muted)' }}>No ROI data</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

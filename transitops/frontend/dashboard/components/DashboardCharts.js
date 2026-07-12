'use client';

import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

if (typeof window !== 'undefined') {
  ChartJS.defaults.color = '#94a3b8';
  ChartJS.defaults.borderColor = 'rgba(148,163,184,0.1)';
}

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

export default function DashboardCharts({ data }) {
  const tripStatusData = {
    labels: data.tripStatusDistribution?.map((item) => item.status) || [],
    datasets: [{
      data: data.tripStatusDistribution?.map((item) => item.count) || [],
      backgroundColor: ['rgba(148,163,184,0.6)', 'rgba(59,130,246,0.7)', 'rgba(16,185,129,0.7)', 'rgba(239,68,68,0.7)'],
      borderWidth: 0,
    }],
  };

  const vehicleTypeData = {
    labels: data.vehicleTypeDistribution?.map((item) => item.type) || [],
    datasets: [{
      data: data.vehicleTypeDistribution?.map((item) => item.count) || [],
      backgroundColor: ['rgba(99,102,241,0.7)', 'rgba(139,92,246,0.7)', 'rgba(16,185,129,0.7)', 'rgba(245,158,11,0.7)', 'rgba(59,130,246,0.7)', 'rgba(236,72,153,0.7)'],
      borderWidth: 0,
    }],
  };

  return (
    <div className="charts-grid">
      <div className="chart-container">
        <h3 className="chart-title">Trip Lifecycle Distribution</h3>
        <p className="chart-subtitle">Monitor draft, dispatched, completed, and cancelled workload across the fleet.</p>
        <div className="chart-wrapper"><Doughnut data={tripStatusData} options={{ ...chartOptions, cutout: '65%' }} /></div>
      </div>
      <div className="chart-container">
        <h3 className="chart-title">Fleet Mix by Vehicle Type</h3>
        <p className="chart-subtitle">See how asset classes are distributed across your operating footprint.</p>
        <div className="chart-wrapper"><Doughnut data={vehicleTypeData} options={chartOptions} /></div>
      </div>
    </div>
  );
}

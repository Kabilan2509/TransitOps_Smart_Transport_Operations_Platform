'use client';

import { Doughnut, Bar, Line } from 'react-chartjs-2';
import { 
  Chart as ChartJS, 
  ArcElement, 
  Tooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  LineElement, 
  PointElement, 
  Filler 
} from 'chart.js';

ChartJS.register(
  ArcElement, 
  Tooltip, 
  Legend, 
  CategoryScale, 
  LinearScale, 
  BarElement, 
  LineElement, 
  PointElement, 
  Filler
);

if (typeof window !== 'undefined') {
  ChartJS.defaults.color = '#94a3b8';
  ChartJS.defaults.borderColor = 'rgba(148,163,184,0.1)';
}

const defaultChartOptions = {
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

export function DoughnutChart({ data, options = {}, cutout = '65%' }) {
  const mergedOptions = {
    ...defaultChartOptions,
    cutout,
    ...options,
  };
  return <Doughnut data={data} options={mergedOptions} />;
}

export function BarChart({ data, options = {}, stacked = false }) {
  const barOptions = {
    ...defaultChartOptions,
    plugins: {
      ...defaultChartOptions.plugins,
      legend: {
        ...defaultChartOptions.plugins.legend,
        display: stacked,
      }
    },
    scales: {
      y: { 
        grid: { color: 'rgba(148,163,184,0.08)' },
        stacked,
      },
      x: { 
        grid: { display: false },
        stacked,
      }
    },
    ...options,
  };
  return <Bar data={data} options={barOptions} />;
}

export function LineChart({ data, options = {} }) {
  const lineOptions = {
    ...defaultChartOptions,
    plugins: {
      ...defaultChartOptions.plugins,
      legend: {
        ...defaultChartOptions.plugins.legend,
        display: true,
      }
    },
    scales: {
      y: { 
        grid: { color: 'rgba(148,163,184,0.08)' },
      },
      x: { 
        grid: { display: false },
      }
    },
    ...options,
  };
  return <Line data={data} options={lineOptions} />;
}

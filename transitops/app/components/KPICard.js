'use client';

export default function KPICard({ label, value, icon: Icon, color = 'indigo', index = 0 }) {
  // Map color names to variables
  const colorMap = {
    indigo: 'var(--accent-primary)',
    green: 'var(--accent-success)',
    amber: 'var(--accent-warning)',
    blue: 'var(--accent-info)',
    red: 'var(--accent-danger)',
    purple: 'var(--accent-secondary)'
  };

  const cssColor = colorMap[color] || colorMap.indigo;

  return (
    <div
      className={`kpi-card animate-slide-up stagger-${index + 1}`}
      style={{ '--kpi-color': cssColor }}
    >
      {Icon && (
        <div className={`kpi-icon ${color}`}>
          <Icon size={22} />
        </div>
      )}
      <div className="kpi-content">
        <div className="kpi-value">{value}</div>
        <div className="kpi-label">{label}</div>
      </div>
    </div>
  );
}

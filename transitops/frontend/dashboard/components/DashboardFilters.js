'use client';

export default function DashboardFilters({ filters, filterOptions, onChange, onReset }) {
  return (
    <div className="table-container filter-panel" style={{ marginBottom: 20 }}>
      <div className="table-toolbar">
        <div>
          <h3 className="card-title">Operational Filters</h3>
          <p className="filter-panel-text">Slice transport activity by vehicle type, lifecycle status, and operating region.</p>
        </div>
        <div className="table-toolbar-left" style={{ flexWrap: 'wrap', gap: 12 }}>
          <select className="filter-select" value={filters.vehicleType} onChange={(e) => onChange('vehicleType', e.target.value)}>
            <option value="">All Vehicle Types</option>
            {(filterOptions?.vehicleTypes || []).map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>

          <select className="filter-select" value={filters.vehicleStatus} onChange={(e) => onChange('vehicleStatus', e.target.value)}>
            <option value="">All Vehicle Statuses</option>
            {(filterOptions?.vehicleStatuses || []).map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>

          <select className="filter-select" value={filters.region} onChange={(e) => onChange('region', e.target.value)}>
            <option value="">All Regions</option>
            {(filterOptions?.regions || []).map((region) => (
              <option key={region} value={region}>{region}</option>
            ))}
          </select>
        </div>

        <button className="btn btn-secondary" onClick={onReset}>Reset Filters</button>
      </div>
    </div>
  );
}

'use client';

export default function StatusBadge({ status, type = 'dot' }) {
  const badgeClasses = {
    // Vehicles
    'Available': 'badge-success',
    'On Trip': 'badge-info',
    'In Shop': 'badge-warning',
    'Retired': 'badge-danger',
    
    // Drivers
    'Off Duty': 'badge-default',
    'Suspended': 'badge-danger',
    
    // Trips
    'Draft': 'badge-default',
    'Dispatched': 'badge-info',
    'Completed': 'badge-success',
    'Cancelled': 'badge-danger',
    
    // Maintenance
    'Open': 'badge-warning',
    'In Progress': 'badge-info',
    'Closed': 'badge-success',
  };

  const badgeClass = badgeClasses[status] || 'badge-default';

  return (
    <span className={`badge ${type === 'dot' ? 'badge-dot' : ''} ${badgeClass}`}>
      {status}
    </span>
  );
}

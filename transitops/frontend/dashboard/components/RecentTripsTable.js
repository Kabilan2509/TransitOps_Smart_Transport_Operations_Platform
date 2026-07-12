'use client';

const STATUS_BADGES = {
  Draft: 'badge-default',
  Dispatched: 'badge-info',
  Completed: 'badge-success',
  Cancelled: 'badge-danger',
};

export default function RecentTripsTable({ trips }) {
  return (
    <div className="table-container" style={{ marginTop: 20 }}>
      <div className="table-toolbar">
        <div>
          <h3 className="card-title">Dispatch Watchlist</h3>
          <p className="filter-panel-text">Latest trip activity across planning, dispatch, completion, and cancellation.</p>
        </div>
      </div>
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Trip #</th><th>Route</th><th>Vehicle</th><th>Driver</th><th>Status</th><th>Date</th>
            </tr>
          </thead>
          <tbody>
            {(trips || []).map((trip) => (
              <tr key={trip.id}>
                <td style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>{trip.trip_number}</td>
                <td>{trip.source} {'->'} {trip.destination}</td>
                <td>{trip.vehicle_reg || '-'}</td>
                <td>{trip.driver_name || '-'}</td>
                <td><span className={`badge badge-dot ${STATUS_BADGES[trip.status]}`}>{trip.status}</span></td>
                <td style={{ color: 'var(--text-secondary)' }}>{trip.created_at ? new Date(trip.created_at).toLocaleDateString() : '-'}</td>
              </tr>
            ))}
            {(!trips || trips.length === 0) && (
              <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>No trips yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

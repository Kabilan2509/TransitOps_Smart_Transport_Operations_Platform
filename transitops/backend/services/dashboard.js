const { queryAll, queryOne } = require('@/lib/db/index');

function buildVehicleFilterClause(filters, alias = 'v') {
  const conditions = [];
  const params = [];

  if (filters.vehicleType) {
    conditions.push(`${alias}.type = ?`);
    params.push(filters.vehicleType);
  }

  if (filters.vehicleStatus) {
    conditions.push(`${alias}.status = ?`);
    params.push(filters.vehicleStatus);
  }

  if (filters.region) {
    conditions.push(`${alias}.region = ?`);
    params.push(filters.region);
  }

  return {
    clause: conditions.length ? ` AND ${conditions.join(' AND ')}` : '',
    params,
  };
}

function getDashboardFilters(searchParams) {
  return {
    vehicleType: searchParams.get('vehicleType') || '',
    vehicleStatus: searchParams.get('vehicleStatus') || '',
    region: searchParams.get('region') || '',
  };
}

function toNumber(value) {
  return Number(value || 0);
}

function formatCurrency(value) {
  return `Rs ${toNumber(value).toLocaleString('en-IN')}`;
}

function pickRoleFocus(role) {
  const roleMap = {
    fleet_manager: {
      title: 'Fleet manager focus',
      description: 'Prioritize asset readiness, maintenance clearance, and dispatchable vehicle depth.',
      primaryMetric: 'Fleet Health',
    },
    driver: {
      title: 'Driver operations focus',
      description: 'Stay on top of dispatch-ready assets, trip queue volume, and route execution flow.',
      primaryMetric: 'Dispatch Readiness',
    },
    safety_officer: {
      title: 'Safety officer focus',
      description: 'Watch expiring licenses, suspended drivers, and compliance blockers before allocation.',
      primaryMetric: 'Compliance Center',
    },
    financial_analyst: {
      title: 'Financial analyst focus',
      description: 'Track profit per trip, operating hotspots, and regional cost concentration.',
      primaryMetric: 'Profitability',
    },
  };

  return roleMap[role] || roleMap.fleet_manager;
}

function getDashboardData(db, filters = {}, user = null) {
  const vehicleFilter = buildVehicleFilterClause(filters);
  const tripVehicleFilter = buildVehicleFilterClause(filters, 'v');
  const driverVehicleFilter = buildVehicleFilterClause(filters, 'v');

  const totalVehicles = queryOne(
    db,
    `SELECT COUNT(*) as count FROM vehicles v WHERE 1=1${vehicleFilter.clause}`,
    vehicleFilter.params
  )?.count || 0;

  const availableVehicles = queryOne(
    db,
    `SELECT COUNT(*) as count FROM vehicles v WHERE v.status = 'Available'${vehicleFilter.clause}`,
    vehicleFilter.params
  )?.count || 0;

  const onTripVehicles = queryOne(
    db,
    `SELECT COUNT(*) as count FROM vehicles v WHERE v.status = 'On Trip'${vehicleFilter.clause}`,
    vehicleFilter.params
  )?.count || 0;

  const inShopVehicles = queryOne(
    db,
    `SELECT COUNT(*) as count FROM vehicles v WHERE v.status = 'In Shop'${vehicleFilter.clause}`,
    vehicleFilter.params
  )?.count || 0;

  const retiredVehicles = queryOne(
    db,
    `SELECT COUNT(*) as count FROM vehicles v WHERE v.status = 'Retired'${vehicleFilter.clause}`,
    vehicleFilter.params
  )?.count || 0;

  const totalDrivers = queryOne(
    db,
    `SELECT COUNT(DISTINCT d.id) as count
     FROM drivers d
     LEFT JOIN trips t ON t.driver_id = d.id
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE 1=1${driverVehicleFilter.clause}`,
    driverVehicleFilter.params
  )?.count || 0;

  const availableDrivers = queryOne(
    db,
    `SELECT COUNT(DISTINCT d.id) as count
     FROM drivers d
     LEFT JOIN trips t ON t.driver_id = d.id
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE d.status = 'Available'${driverVehicleFilter.clause}`,
    driverVehicleFilter.params
  )?.count || 0;

  const compliantDrivers = queryOne(
    db,
    `SELECT COUNT(DISTINCT d.id) as count
     FROM drivers d
     LEFT JOIN trips t ON t.driver_id = d.id
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE d.status = 'Available'
       AND date(d.license_expiry) >= date('now')${driverVehicleFilter.clause}`,
    driverVehicleFilter.params
  )?.count || 0;

  const onDutyDrivers = queryOne(
    db,
    `SELECT COUNT(DISTINCT d.id) as count
     FROM drivers d
     LEFT JOIN trips t ON t.driver_id = d.id
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE d.status = 'On Trip'${driverVehicleFilter.clause}`,
    driverVehicleFilter.params
  )?.count || 0;

  const totalTrips = queryOne(
    db,
    `SELECT COUNT(*) as count
     FROM trips t
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE 1=1${tripVehicleFilter.clause}`,
    tripVehicleFilter.params
  )?.count || 0;

  const activeTrips = queryOne(
    db,
    `SELECT COUNT(*) as count
     FROM trips t
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE t.status = 'Dispatched'${tripVehicleFilter.clause}`,
    tripVehicleFilter.params
  )?.count || 0;

  const pendingTrips = queryOne(
    db,
    `SELECT COUNT(*) as count
     FROM trips t
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE t.status = 'Draft'${tripVehicleFilter.clause}`,
    tripVehicleFilter.params
  )?.count || 0;

  const completedTrips = queryOne(
    db,
    `SELECT COUNT(*) as count
     FROM trips t
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE t.status = 'Completed'${tripVehicleFilter.clause}`,
    tripVehicleFilter.params
  )?.count || 0;

  const activeFleet = totalVehicles - retiredVehicles;
  const fleetUtilization = activeFleet > 0 ? (onTripVehicles / activeFleet) * 100 : 0;

  const recentTrips = queryAll(
    db,
    `SELECT t.*, v.registration_number as vehicle_reg, v.name_model as vehicle_name, d.name as driver_name
     FROM trips t
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     LEFT JOIN drivers d ON t.driver_id = d.id
     WHERE 1=1${tripVehicleFilter.clause}
     ORDER BY COALESCE(t.dispatched_at, t.completed_at, t.created_at) DESC
     LIMIT 8`,
    tripVehicleFilter.params
  );

  const expiringDrivers = queryAll(
    db,
    `SELECT d.id, d.name, d.license_number, d.license_expiry, d.status,
            CAST(julianday(d.license_expiry) - julianday('now') AS INTEGER) as days_until_expiry
     FROM drivers d
     WHERE julianday(d.license_expiry) - julianday('now') <= 30
     ORDER BY d.license_expiry ASC
     LIMIT 6`
  );

  const suspendedDrivers = queryAll(
    db,
    `SELECT d.id, d.name, d.license_expiry, d.status
     FROM drivers d
     WHERE d.status = 'Suspended'
     ORDER BY d.created_at DESC
     LIMIT 5`
  );

  const maintenanceAlerts = queryAll(
    db,
    `SELECT m.id, m.type, m.status, m.created_at, v.id as vehicle_id, v.registration_number, v.name_model
     FROM maintenance_logs m
     JOIN vehicles v ON v.id = m.vehicle_id
     WHERE m.status IN ('Open', 'In Progress')
     ORDER BY m.created_at ASC
     LIMIT 6`
  );

  const costHotspots = queryAll(
    db,
    `SELECT v.id, v.registration_number, v.name_model,
            COALESCE((SELECT SUM(f.cost) FROM fuel_logs f WHERE f.vehicle_id = v.id), 0) as fuel_cost,
            COALESCE((SELECT SUM(m.cost) FROM maintenance_logs m WHERE m.vehicle_id = v.id), 0) as maintenance_cost,
            COALESCE((SELECT SUM(e.amount) FROM expenses e WHERE e.vehicle_id = v.id), 0) as expense_cost,
            COALESCE((SELECT SUM(t.revenue) FROM trips t WHERE t.vehicle_id = v.id AND t.status = 'Completed'), 0) as revenue
     FROM vehicles v
     ORDER BY (fuel_cost + maintenance_cost + expense_cost) DESC
     LIMIT 5`
  ).map((row) => ({
    ...row,
    total_cost: toNumber(row.fuel_cost) + toNumber(row.maintenance_cost) + toNumber(row.expense_cost),
  }));

  const vehicleTypeDistribution = queryAll(
    db,
    `SELECT v.type, COUNT(*) as count
     FROM vehicles v
     WHERE 1=1${buildVehicleFilterClause({ ...filters, vehicleType: '' }).clause}
     GROUP BY v.type`,
    buildVehicleFilterClause({ ...filters, vehicleType: '' }).params
  );

  const tripStatusDistribution = queryAll(
    db,
    `SELECT t.status, COUNT(*) as count
     FROM trips t
     LEFT JOIN vehicles v ON t.vehicle_id = v.id
     WHERE 1=1${tripVehicleFilter.clause}
     GROUP BY t.status`,
    tripVehicleFilter.params
  );

  const topPerformerDrivers = queryAll(
    db,
    `SELECT d.id, d.name, d.safety_score, d.status,
            COUNT(t.id) as total_trips,
            COALESCE(SUM(CASE WHEN t.status = 'Completed' THEN t.revenue ELSE 0 END), 0) as revenue
     FROM drivers d
     LEFT JOIN trips t ON t.driver_id = d.id
     GROUP BY d.id
     ORDER BY d.safety_score DESC, total_trips DESC
     LIMIT 5`
  );

  const topRiskVehicles = costHotspots
    .map((vehicle) => {
      const openMaintenance = maintenanceAlerts.some((entry) => entry.vehicle_id === vehicle.id) ? 20 : 0;
      const costPenalty = Math.min(25, vehicle.total_cost / 2500);
      const onTripPenalty = vehicle.status === 'On Trip' ? 5 : 0;
      const riskScore = Math.min(100, Math.round(openMaintenance + costPenalty + onTripPenalty + 20));
      return {
        id: vehicle.id,
        registration_number: vehicle.registration_number,
        name_model: vehicle.name_model,
        riskScore,
        totalCost: vehicle.total_cost,
        reason: openMaintenance
          ? 'Maintenance and cost pressure'
          : 'High operating cost trend',
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 5);

  const documentExpiry = queryAll(
    db,
    `SELECT vd.id, vd.document_name, vd.document_type, vd.expiry_date,
            v.id as vehicle_id, v.registration_number, v.name_model,
            CAST(julianday(vd.expiry_date) - julianday('now') AS INTEGER) as days_until_expiry
     FROM vehicle_documents vd
     JOIN vehicles v ON v.id = vd.vehicle_id
     WHERE vd.expiry_date IS NOT NULL
       AND julianday(vd.expiry_date) - julianday('now') <= 45
     ORDER BY vd.expiry_date ASC
     LIMIT 8`
  );

  const reminderSchedule = queryAll(
    db,
    `SELECT lr.id, lr.recipient_email, lr.subject, lr.status, lr.sent_at, d.name as driver_name
     FROM license_reminders lr
     JOIN drivers d ON d.id = lr.driver_id
     ORDER BY lr.sent_at DESC
     LIMIT 6`
  );

  const serviceCalendar = queryAll(
    db,
    `SELECT m.id, m.type, m.status, m.created_at, m.closed_at,
            v.registration_number, v.name_model
     FROM maintenance_logs m
     JOIN vehicles v ON v.id = m.vehicle_id
     ORDER BY CASE WHEN m.status IN ('Open', 'In Progress') THEN 0 ELSE 1 END, COALESCE(m.closed_at, m.created_at) ASC
     LIMIT 8`
  ).map((item) => ({
    ...item,
    scheduled_for: item.closed_at || item.created_at,
  }));

  const tripProfitability = queryAll(
    db,
    `SELECT t.id, t.trip_number, t.source, t.destination, t.status, t.revenue,
            v.registration_number, d.name as driver_name,
            COALESCE((SELECT SUM(f.cost) FROM fuel_logs f WHERE f.trip_id = t.id), 0) as fuel_cost,
            COALESCE((SELECT SUM(e.amount) FROM expenses e WHERE e.trip_id = t.id), 0) as expense_cost
     FROM trips t
     LEFT JOIN vehicles v ON v.id = t.vehicle_id
     LEFT JOIN drivers d ON d.id = t.driver_id
     WHERE t.status = 'Completed'
     ORDER BY t.completed_at DESC, t.created_at DESC
     LIMIT 8`
  ).map((trip) => {
    const totalCost = toNumber(trip.fuel_cost) + toNumber(trip.expense_cost);
    const margin = toNumber(trip.revenue) - totalCost;
    return {
      ...trip,
      total_cost: totalCost,
      margin,
      margin_pct: toNumber(trip.revenue) > 0 ? (margin / toNumber(trip.revenue)) * 100 : 0,
    };
  });

  const regionAnalytics = queryAll(
    db,
    `SELECT v.region,
            COUNT(DISTINCT v.id) as vehicle_count,
            COUNT(DISTINCT CASE WHEN v.status = 'On Trip' THEN v.id END) as active_vehicle_count,
            COUNT(DISTINCT t.id) as trip_count,
            COALESCE(SUM(CASE WHEN t.status = 'Completed' THEN t.revenue ELSE 0 END), 0) as revenue,
            COALESCE(SUM(DISTINCT CASE WHEN e.type = 'Maintenance' THEN e.amount ELSE 0 END), 0) as maintenance_cost
     FROM vehicles v
     LEFT JOIN trips t ON t.vehicle_id = v.id
     LEFT JOIN expenses e ON e.vehicle_id = v.id
     WHERE 1=1${vehicleFilter.clause}
     GROUP BY v.region
     ORDER BY revenue DESC, vehicle_count DESC`,
    vehicleFilter.params
  ).map((region) => ({
    ...region,
    utilization: toNumber(region.vehicle_count) > 0
      ? (toNumber(region.active_vehicle_count) / toNumber(region.vehicle_count)) * 100
      : 0,
  }));

  const complianceCenter = {
    compliantDrivers,
    expiredOrExpiringDrivers: expiringDrivers.length,
    suspendedDrivers: suspendedDrivers.length,
    expiringVehicleDocuments: documentExpiry.length,
    openMaintenanceBlocks: maintenanceAlerts.length,
  };

  const dispatchReadinessScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        ((availableVehicles * 0.45) + (compliantDrivers * 0.45) - (maintenanceAlerts.length * 0.2) - (expiringDrivers.length * 0.15))
        / Math.max(1, activeFleet || totalVehicles || 1) * 100
      )
    )
  );

  const fleetHealthScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        (availableVehicles / Math.max(1, activeFleet || 1)) * 50 +
        (compliantDrivers / Math.max(1, totalDrivers || 1)) * 30 +
        ((documentExpiry.length === 0 ? 1 : Math.max(0, 1 - documentExpiry.length / Math.max(1, totalVehicles)))) * 20
      )
    )
  );

  const roleFocus = pickRoleFocus(user?.role);

  const quickActions = [
    { label: 'Register vehicle', href: '/vehicles', description: 'Add new fleet assets and document metadata.' },
    { label: 'Review drivers', href: '/drivers', description: 'Check compliance and trigger reminder flows.' },
    { label: 'Dispatch trips', href: '/trips', description: 'Clear pending drafts into live operations.' },
    { label: 'Schedule service', href: '/maintenance', description: 'Move blocked vehicles into tracked maintenance.' },
    { label: 'Track costs', href: '/fuel-expenses', description: 'Log fuel and cost events for ROI visibility.' },
    { label: 'Open reports', href: '/reports', description: 'Export analytics for judges and stakeholders.' },
  ];

  const actionItems = [];
  if (expiringDrivers.length > 0) {
    actionItems.push({
      severity: 'warning',
      title: `${expiringDrivers.length} driver licenses need attention`,
      description: 'License compliance review is needed before the next dispatch window.',
      items: expiringDrivers.map((driver) => `${driver.name} (${driver.license_expiry})`),
    });
  }
  if (maintenanceAlerts.length > 0) {
    actionItems.push({
      severity: 'danger',
      title: `${maintenanceAlerts.length} vehicles are blocked by maintenance`,
      description: 'These assets should remain outside the dispatch pool until work is closed.',
      items: maintenanceAlerts.map((entry) => `${entry.registration_number} - ${entry.type} (${entry.status})`),
    });
  }
  if (pendingTrips > 0) {
    actionItems.push({
      severity: 'info',
      title: `${pendingTrips} trip${pendingTrips === 1 ? '' : 's'} still waiting for dispatch`,
      description: 'Draft trips are ready for allocator review and confirmation.',
      items: recentTrips.filter((trip) => trip.status === 'Draft').map((trip) => `${trip.trip_number}: ${trip.source} to ${trip.destination}`),
    });
  }
  if (documentExpiry.length > 0) {
    actionItems.push({
      severity: 'warning',
      title: `${documentExpiry.length} vehicle documents are nearing expiry`,
      description: 'Fleet compliance documents need renewal planning.',
      items: documentExpiry.map((doc) => `${doc.registration_number} - ${doc.document_type} (${doc.expiry_date})`),
    });
  }

  const topCostVehicle = costHotspots[0];
  const operationalInsight = topCostVehicle ? {
    title: `${topCostVehicle.registration_number} is the highest operational cost vehicle`,
    description: `${topCostVehicle.name_model} has accumulated ${formatCurrency(topCostVehicle.total_cost)} in logged fuel, maintenance, and expense activity.`,
  } : null;

  const activityTimeline = [
    ...recentTrips.map((trip) => ({
      id: `trip-${trip.id}`,
      category: 'Trip',
      title: `${trip.trip_number} ${trip.status.toLowerCase()}`,
      detail: `${trip.source} to ${trip.destination} with ${trip.driver_name || 'unassigned driver'}`,
      timestamp: trip.completed_at || trip.dispatched_at || trip.created_at,
      tone: trip.status === 'Completed' ? 'success' : trip.status === 'Dispatched' ? 'info' : 'default',
    })),
    ...maintenanceAlerts.map((entry) => ({
      id: `maintenance-${entry.id}`,
      category: 'Maintenance',
      title: `${entry.registration_number} in ${entry.status}`,
      detail: entry.type,
      timestamp: entry.created_at,
      tone: 'warning',
    })),
    ...reminderSchedule.map((reminder) => ({
      id: `reminder-${reminder.id}`,
      category: 'Reminder',
      title: `Reminder sent to ${reminder.driver_name}`,
      detail: reminder.subject,
      timestamp: reminder.sent_at,
      tone: 'info',
    })),
  ]
    .filter((entry) => entry.timestamp)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 10);

  const auditFeed = [
    ...documentExpiry.map((doc) => ({
      id: `doc-${doc.id}`,
      type: 'Document expiry',
      message: `${doc.registration_number} ${doc.document_type} expires ${doc.expiry_date}`,
      timestamp: doc.expiry_date,
    })),
    ...serviceCalendar.map((entry) => ({
      id: `service-${entry.id}`,
      type: 'Service workflow',
      message: `${entry.registration_number} ${entry.type} is ${entry.status}`,
      timestamp: entry.scheduled_for,
    })),
    ...tripProfitability.map((trip) => ({
      id: `profit-${trip.id}`,
      type: 'Trip profitability',
      message: `${trip.trip_number} delivered ${formatCurrency(trip.margin)} margin`,
      timestamp: trip.completed_at || trip.created_at,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 8);

  const reminderScheduler = {
    autoWindow: '30 days before license expiry',
    lastRunAt: reminderSchedule[0]?.sent_at || null,
    sentCount: reminderSchedule.length,
    pendingComplianceReviews: expiringDrivers.length,
  };

  const filterOptions = {
    vehicleTypes: queryAll(db, 'SELECT DISTINCT type FROM vehicles ORDER BY type').map((row) => row.type),
    vehicleStatuses: ['Available', 'On Trip', 'In Shop', 'Retired'],
    regions: queryAll(db, 'SELECT DISTINCT region FROM vehicles ORDER BY region').map((row) => row.region),
  };

  return {
    totalVehicles,
    availableVehicles,
    onTripVehicles,
    inShopVehicles,
    retiredVehicles,
    totalDrivers,
    availableDrivers,
    compliantDrivers,
    onDutyDrivers,
    totalTrips,
    activeTrips,
    pendingTrips,
    completedTrips,
    fleetUtilization,
    dispatchReadinessScore,
    fleetHealthScore,
    recentTrips,
    actionItems,
    operationalInsight,
    vehicleTypeDistribution,
    tripStatusDistribution,
    filters,
    filterOptions,
    roleFocus,
    quickActions,
    topRiskVehicles,
    topPerformerDrivers,
    complianceCenter,
    documentExpiry,
    reminderSchedule,
    reminderScheduler,
    serviceCalendar,
    tripProfitability,
    regionAnalytics,
    activityTimeline,
    auditFeed,
    costHotspots,
  };
}

module.exports = {
  getDashboardData,
  getDashboardFilters,
};

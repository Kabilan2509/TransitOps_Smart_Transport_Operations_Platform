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

function getDashboardData(db, filters = {}) {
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
     ORDER BY t.created_at DESC
     LIMIT 5`,
    tripVehicleFilter.params
  );

  const expiringDrivers = queryAll(
    db,
    `SELECT d.id, d.name, d.license_expiry, d.status
     FROM drivers d
     WHERE julianday(d.license_expiry) - julianday('now') <= 30
     ORDER BY d.license_expiry ASC
     LIMIT 5`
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
    `SELECT m.id, m.type, m.status, v.registration_number, v.name_model
     FROM maintenance_logs m
     JOIN vehicles v ON v.id = m.vehicle_id
     WHERE m.status IN ('Open', 'In Progress')
     ORDER BY m.created_at DESC
     LIMIT 5`
  );

  const costHotspots = queryAll(
    db,
    `SELECT v.registration_number, v.name_model,
            COALESCE(SUM(DISTINCT fl.cost), 0) + COALESCE(SUM(DISTINCT CASE WHEN e.type = 'Maintenance' THEN e.amount ELSE 0 END), 0) AS total_cost
     FROM vehicles v
     LEFT JOIN fuel_logs fl ON fl.vehicle_id = v.id
     LEFT JOIN expenses e ON e.vehicle_id = v.id
     GROUP BY v.id
     ORDER BY total_cost DESC
     LIMIT 3`
  );

  const actionItems = [];
  if (expiringDrivers.length > 0) {
    actionItems.push({
      severity: 'warning',
      title: `${expiringDrivers.length} driver licenses need attention`,
      description: `License compliance review needed before next dispatch window.`,
      items: expiringDrivers.map((driver) => `${driver.name} (${driver.license_expiry})`),
    });
  }
  if (maintenanceAlerts.length > 0) {
    actionItems.push({
      severity: 'danger',
      title: `${maintenanceAlerts.length} vehicles are blocked by maintenance`,
      description: 'These assets should stay out of the dispatch pool until work closes.',
      items: maintenanceAlerts.map((entry) => `${entry.registration_number} - ${entry.type} (${entry.status})`),
    });
  }
  if (pendingTrips > 0) {
    actionItems.push({
      severity: 'info',
      title: `${pendingTrips} trip${pendingTrips === 1 ? '' : 's'} still waiting for dispatch`,
      description: 'Draft trips are ready for allocator review and dispatch confirmation.',
      items: recentTrips.filter((trip) => trip.status === 'Draft').map((trip) => `${trip.trip_number}: ${trip.source} to ${trip.destination}`),
    });
  }
  if (suspendedDrivers.length > 0) {
    actionItems.push({
      severity: 'danger',
      title: `${suspendedDrivers.length} suspended driver${suspendedDrivers.length === 1 ? '' : 's'} cannot be assigned`,
      description: 'Keep these profiles out of trip planning until reinstated.',
      items: suspendedDrivers.map((driver) => `${driver.name} (${driver.status})`),
    });
  }

  const topCostVehicle = costHotspots[0];
  const operationalInsight = topCostVehicle ? {
    title: `${topCostVehicle.registration_number} is the highest operational cost vehicle`,
    description: `${topCostVehicle.name_model} has accumulated Rs ${Number(topCostVehicle.total_cost || 0).toLocaleString()} in fuel and maintenance-linked costs.`,
  } : null;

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
    onDutyDrivers,
    totalTrips,
    activeTrips,
    pendingTrips,
    completedTrips,
    fleetUtilization,
    recentTrips,
    actionItems,
    operationalInsight,
    vehicleTypeDistribution,
    tripStatusDistribution,
    filters,
    filterOptions,
  };
}

module.exports = {
  getDashboardData,
  getDashboardFilters,
};

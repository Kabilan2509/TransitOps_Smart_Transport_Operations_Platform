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

import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();

    // Vehicle counts
    const totalVehicles = queryOne(db, 'SELECT COUNT(*) as count FROM vehicles')?.count || 0;
    const availableVehicles = queryOne(db, "SELECT COUNT(*) as count FROM vehicles WHERE status = 'Available'")?.count || 0;
    const onTripVehicles = queryOne(db, "SELECT COUNT(*) as count FROM vehicles WHERE status = 'On Trip'")?.count || 0;
    const inShopVehicles = queryOne(db, "SELECT COUNT(*) as count FROM vehicles WHERE status = 'In Shop'")?.count || 0;
    const retiredVehicles = queryOne(db, "SELECT COUNT(*) as count FROM vehicles WHERE status = 'Retired'")?.count || 0;

    // Driver counts
    const totalDrivers = queryOne(db, 'SELECT COUNT(*) as count FROM drivers')?.count || 0;
    const availableDrivers = queryOne(db, "SELECT COUNT(*) as count FROM drivers WHERE status = 'Available'")?.count || 0;
    const onDutyDrivers = queryOne(db, "SELECT COUNT(*) as count FROM drivers WHERE status = 'On Trip'")?.count || 0;

    // Trip counts
    const totalTrips = queryOne(db, 'SELECT COUNT(*) as count FROM trips')?.count || 0;
    const activeTrips = queryOne(db, "SELECT COUNT(*) as count FROM trips WHERE status = 'Dispatched'")?.count || 0;
    const pendingTrips = queryOne(db, "SELECT COUNT(*) as count FROM trips WHERE status = 'Draft'")?.count || 0;
    const completedTrips = queryOne(db, "SELECT COUNT(*) as count FROM trips WHERE status = 'Completed'")?.count || 0;

    // Fleet utilization
    const activeFleet = totalVehicles - retiredVehicles;
    const fleetUtilization = activeFleet > 0 ? (onTripVehicles / activeFleet) * 100 : 0;

    // Recent trips
    const recentTrips = queryAll(db,
      `SELECT t.*, v.registration_number as vehicle_reg, v.name_model as vehicle_name, d.name as driver_name
       FROM trips t
       LEFT JOIN vehicles v ON t.vehicle_id = v.id
       LEFT JOIN drivers d ON t.driver_id = d.id
       ORDER BY t.created_at DESC LIMIT 5`
    );

    // Vehicle type distribution
    const vehicleTypeDistribution = queryAll(db, 'SELECT type, COUNT(*) as count FROM vehicles GROUP BY type');

    // Trip status distribution
    const tripStatusDistribution = queryAll(db, 'SELECT status, COUNT(*) as count FROM trips GROUP BY status');

    return NextResponse.json({
      totalVehicles, availableVehicles, onTripVehicles, inShopVehicles, retiredVehicles,
      totalDrivers, availableDrivers, onDutyDrivers,
      totalTrips, activeTrips, pendingTrips, completedTrips,
      fleetUtilization,
      recentTrips,
      vehicleTypeDistribution,
      tripStatusDistribution,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

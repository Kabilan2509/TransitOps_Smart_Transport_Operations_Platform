import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const status = url.searchParams.get('status');
    const region = url.searchParams.get('region');

    // Build vehicle query filters
    let vWhere = '1=1';
    const vParams = [];
    if (type) { vWhere += ' AND type = ?'; vParams.push(type); }
    if (status) { vWhere += ' AND status = ?'; vParams.push(status); }
    if (region) { vWhere += ' AND region = ?'; vParams.push(region); }

    // Vehicle counts (filtered)
    const totalVehicles = queryOne(db, `SELECT COUNT(*) as count FROM vehicles WHERE ${vWhere}`, vParams)?.count || 0;
    const availableVehicles = queryOne(db, `SELECT COUNT(*) as count FROM vehicles WHERE status = 'Available' AND ${vWhere}`, vParams)?.count || 0;
    const onTripVehicles = queryOne(db, `SELECT COUNT(*) as count FROM vehicles WHERE status = 'On Trip' AND ${vWhere}`, vParams)?.count || 0;
    const inShopVehicles = queryOne(db, `SELECT COUNT(*) as count FROM vehicles WHERE status = 'In Shop' AND ${vWhere}`, vParams)?.count || 0;
    const retiredVehicles = queryOne(db, `SELECT COUNT(*) as count FROM vehicles WHERE status = 'Retired' AND ${vWhere}`, vParams)?.count || 0;

    // Build trip queries linked to vehicles
    let tWhere = '1=1';
    const tParams = [];
    if (type) { tWhere += ' AND v.type = ?'; tParams.push(type); }
    if (status) { tWhere += ' AND v.status = ?'; tParams.push(status); }
    if (region) { tWhere += ' AND v.region = ?'; tParams.push(region); }

    const activeTrips = queryOne(db, 
      `SELECT COUNT(*) as count FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id WHERE t.status = 'Dispatched' AND ${tWhere}`, tParams
    )?.count || 0;

    const pendingTrips = queryOne(db, 
      `SELECT COUNT(*) as count FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id WHERE t.status = 'Draft' AND ${tWhere}`, tParams
    )?.count || 0;

    const completedTrips = queryOne(db, 
      `SELECT COUNT(*) as count FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id WHERE t.status = 'Completed' AND ${tWhere}`, tParams
    )?.count || 0;

    // Driver counts
    const totalDrivers = queryOne(db, 'SELECT COUNT(*) as count FROM drivers')?.count || 0;
    const availableDrivers = queryOne(db, "SELECT COUNT(*) as count FROM drivers WHERE status = 'Available'")?.count || 0;
    // On duty drivers count (matches active trip drivers)
    const onDutyDrivers = queryOne(db, 
      `SELECT COUNT(DISTINCT t.driver_id) as count FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id WHERE t.status = 'Dispatched' AND ${tWhere}`, tParams
    )?.count || 0;

    // Fleet utilization
    const activeFleet = totalVehicles - retiredVehicles;
    const fleetUtilization = activeFleet > 0 ? (onTripVehicles / activeFleet) * 100 : 0;

    // Recent trips (for recent activity feed)
    const recentTrips = queryAll(db,
      `SELECT t.*, v.registration_number as vehicle_reg, v.name_model as vehicle_name, d.name as driver_name
       FROM trips t
       LEFT JOIN vehicles v ON t.vehicle_id = v.id
       LEFT JOIN drivers d ON t.driver_id = d.id
       WHERE ${tWhere.replace(/v\./g, 'v.')}
       ORDER BY t.created_at DESC LIMIT 5`,
       tParams
    );

    // Recent maintenance logs for activity feed
    const recentMaintenance = queryAll(db,
      `SELECT m.*, v.registration_number as vehicle_reg, v.name_model as vehicle_name
       FROM maintenance_logs m
       LEFT JOIN vehicles v ON m.vehicle_id = v.id
       WHERE ${tWhere}
       ORDER BY m.created_at DESC LIMIT 5`,
       tParams
    );

    // Recent expenses for activity feed
    const recentExpenses = queryAll(db,
      `SELECT e.*, v.registration_number as vehicle_reg, v.name_model as vehicle_name
       FROM expenses e
       LEFT JOIN vehicles v ON e.vehicle_id = v.id
       WHERE ${tWhere}
       ORDER BY e.created_at DESC LIMIT 5`,
       tParams
    );

    // Vehicle type distribution (filtered)
    const vehicleTypeDistribution = queryAll(db, 
      `SELECT type, COUNT(*) as count FROM vehicles WHERE ${vWhere} GROUP BY type`, vParams
    );

    // Trip status distribution (filtered)
    const tripStatusDistribution = queryAll(db, 
      `SELECT t.status, COUNT(*) as count FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id WHERE ${tWhere} GROUP BY t.status`, tParams
    );

    // Monthly trips count (filtered)
    const monthlyTrips = queryAll(db,
      `SELECT strftime('%Y-%m', t.created_at) as month, COUNT(*) as count
       FROM trips t
       LEFT JOIN vehicles v ON t.vehicle_id = v.id
       WHERE ${tWhere}
       GROUP BY month ORDER BY month LIMIT 12`,
       tParams
    );

    // Fuel consumption trend (filtered)
    const fuelConsumptionTrend = queryAll(db,
      `SELECT f.date, SUM(f.liters) as liters, SUM(f.cost) as cost
       FROM fuel_logs f
       LEFT JOIN vehicles v ON f.vehicle_id = v.id
       WHERE ${tWhere}
       GROUP BY f.date ORDER BY f.date LIMIT 15`,
       tParams
    );

    return NextResponse.json({
      totalVehicles, availableVehicles, onTripVehicles, inShopVehicles, retiredVehicles,
      totalDrivers, availableDrivers, onDutyDrivers,
      activeTrips, pendingTrips, completedTrips,
      fleetUtilization,
      recentTrips,
      recentMaintenance,
      recentExpenses,
      vehicleTypeDistribution,
      tripStatusDistribution,
      monthlyTrips,
      fuelConsumptionTrend,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

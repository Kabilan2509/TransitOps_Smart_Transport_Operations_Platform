import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();

    // Fuel Efficiency per vehicle
    const fuelEfficiency = queryAll(db,
      `SELECT v.id, v.name_model as vehicle, v.registration_number,
              COALESCE(SUM(t.actual_distance), 0) as totalDistance,
              COALESCE(SUM(t.fuel_consumed), 0) as totalFuel
       FROM vehicles v
       LEFT JOIN trips t ON v.id = t.vehicle_id AND t.status = 'Completed' AND t.fuel_consumed > 0
       GROUP BY v.id
       HAVING totalFuel > 0
       ORDER BY v.name_model`
    ).map(v => ({
      ...v,
      efficiency: v.totalFuel > 0 ? v.totalDistance / v.totalFuel : 0,
    }));

    // Operational Costs per vehicle
    const operationalCosts = queryAll(db,
      `SELECT v.id, v.name_model as vehicle, v.registration_number,
              COALESCE((SELECT SUM(f.cost) FROM fuel_logs f WHERE f.vehicle_id = v.id), 0) as fuelCost,
              COALESCE((SELECT SUM(m.cost) FROM maintenance_logs m WHERE m.vehicle_id = v.id), 0) as maintCost
       FROM vehicles v
       ORDER BY v.name_model`
    ).filter(v => v.fuelCost > 0 || v.maintCost > 0);

    // Vehicle ROI
    const vehicleROI = queryAll(db,
      `SELECT v.id, v.name_model as vehicle, v.registration_number, v.acquisition_cost as acquisitionCost,
              COALESCE((SELECT SUM(t.revenue) FROM trips t WHERE t.vehicle_id = v.id AND t.status = 'Completed'), 0) as revenue,
              COALESCE((SELECT SUM(f.cost) FROM fuel_logs f WHERE f.vehicle_id = v.id), 0) as fuelCost,
              COALESCE((SELECT SUM(m.cost) FROM maintenance_logs m WHERE m.vehicle_id = v.id), 0) as maintCost
       FROM vehicles v
       WHERE v.acquisition_cost > 0
       ORDER BY v.name_model`
    ).map(v => ({
      ...v,
      roi: v.acquisitionCost > 0 ? ((v.revenue - (v.maintCost + v.fuelCost)) / v.acquisitionCost) * 100 : 0,
    }));

    // Monthly trips
    const monthlyTrips = queryAll(db,
      `SELECT strftime('%Y-%m', created_at) as month,
              COUNT(*) as count,
              COALESCE(SUM(revenue), 0) as revenue
       FROM trips
       GROUP BY strftime('%Y-%m', created_at)
       ORDER BY month`
    );

    // Fleet utilization
    const totalVehicles = queryOne(db, 'SELECT COUNT(*) as count FROM vehicles')?.count || 0;
    const retiredVehicles = queryOne(db, "SELECT COUNT(*) as count FROM vehicles WHERE status = 'Retired'")?.count || 0;
    const onTripVehicles = queryOne(db, "SELECT COUNT(*) as count FROM vehicles WHERE status = 'On Trip'")?.count || 0;
    const activeFleet = totalVehicles - retiredVehicles;
    const fleetUtilization = activeFleet > 0 ? (onTripVehicles / activeFleet) * 100 : 0;

    return NextResponse.json({
      fuelEfficiency,
      operationalCosts,
      vehicleROI,
      monthlyTrips,
      fleetUtilization,
    });
  } catch (error) {
    console.error('Reports error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

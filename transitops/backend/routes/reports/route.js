import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();

    const fuelEfficiency = queryAll(
      db,
      `SELECT v.id, v.name_model as vehicle, v.registration_number,
              COALESCE(SUM(t.actual_distance), 0) as totalDistance,
              COALESCE(SUM(t.fuel_consumed), 0) as totalFuel
       FROM vehicles v
       LEFT JOIN trips t ON v.id = t.vehicle_id AND t.status = 'Completed' AND t.fuel_consumed > 0
       GROUP BY v.id
       HAVING totalFuel > 0
       ORDER BY v.name_model`
    ).map((vehicle) => ({
      ...vehicle,
      efficiency: vehicle.totalFuel > 0 ? vehicle.totalDistance / vehicle.totalFuel : 0,
    }));

    const operationalCosts = queryAll(
      db,
      `SELECT v.id, v.name_model as vehicle, v.registration_number,
              COALESCE((SELECT SUM(f.cost) FROM fuel_logs f WHERE f.vehicle_id = v.id), 0) as fuelCost,
              COALESCE((SELECT SUM(m.cost) FROM maintenance_logs m WHERE m.vehicle_id = v.id), 0) as maintCost
       FROM vehicles v
       ORDER BY v.name_model`
    ).filter((vehicle) => vehicle.fuelCost > 0 || vehicle.maintCost > 0);

    const vehicleROI = queryAll(
      db,
      `SELECT v.id, v.name_model as vehicle, v.registration_number, v.acquisition_cost as acquisitionCost,
              COALESCE((SELECT SUM(t.revenue) FROM trips t WHERE t.vehicle_id = v.id AND t.status = 'Completed'), 0) as revenue,
              COALESCE((SELECT SUM(f.cost) FROM fuel_logs f WHERE f.vehicle_id = v.id), 0) as fuelCost,
              COALESCE((SELECT SUM(m.cost) FROM maintenance_logs m WHERE m.vehicle_id = v.id), 0) as maintCost
       FROM vehicles v
       WHERE v.acquisition_cost > 0
       ORDER BY v.name_model`
    ).map((vehicle) => ({
      ...vehicle,
      roi: vehicle.acquisitionCost > 0
        ? ((vehicle.revenue - (vehicle.maintCost + vehicle.fuelCost)) / vehicle.acquisitionCost) * 100
        : 0,
    }));

    const monthlyTrips = queryAll(
      db,
      `SELECT strftime('%Y-%m', created_at) as month,
              COUNT(*) as count,
              COALESCE(SUM(revenue), 0) as revenue
       FROM trips
       GROUP BY strftime('%Y-%m', created_at)
       ORDER BY month`
    );

    const tripProfitability = queryAll(
      db,
      `SELECT t.id, t.trip_number, t.source, t.destination, t.revenue, t.completed_at,
              v.registration_number, v.name_model,
              d.name as driver_name,
              COALESCE((SELECT SUM(f.cost) FROM fuel_logs f WHERE f.trip_id = t.id), 0) as fuelCost,
              COALESCE((SELECT SUM(e.amount) FROM expenses e WHERE e.trip_id = t.id), 0) as expenseCost
       FROM trips t
       LEFT JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN drivers d ON d.id = t.driver_id
       WHERE t.status = 'Completed'
       ORDER BY t.completed_at DESC, t.created_at DESC`
    ).map((trip) => {
      const totalCost = Number(trip.fuelCost || 0) + Number(trip.expenseCost || 0);
      const profit = Number(trip.revenue || 0) - totalCost;
      return {
        ...trip,
        totalCost,
        profit,
        marginPct: Number(trip.revenue || 0) > 0 ? (profit / Number(trip.revenue || 0)) * 100 : 0,
      };
    });

    const regionAnalytics = queryAll(
      db,
      `SELECT v.region,
              COUNT(DISTINCT v.id) as vehicleCount,
              COUNT(DISTINCT CASE WHEN v.status = 'On Trip' THEN v.id END) as activeVehicles,
              COUNT(DISTINCT t.id) as tripCount,
              COALESCE(SUM(CASE WHEN t.status = 'Completed' THEN t.revenue ELSE 0 END), 0) as revenue,
              COALESCE(SUM(DISTINCT CASE WHEN e.type = 'Maintenance' THEN e.amount ELSE 0 END), 0) as maintenanceCost
       FROM vehicles v
       LEFT JOIN trips t ON t.vehicle_id = v.id
       LEFT JOIN expenses e ON e.vehicle_id = v.id
       GROUP BY v.region
       ORDER BY revenue DESC, vehicleCount DESC`
    ).map((region) => ({
      ...region,
      utilization: Number(region.vehicleCount || 0) > 0
        ? (Number(region.activeVehicles || 0) / Number(region.vehicleCount || 0)) * 100
        : 0,
    }));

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
      tripProfitability,
      regionAnalytics,
      fleetUtilization,
    });
  } catch (error) {
    console.error('Reports error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

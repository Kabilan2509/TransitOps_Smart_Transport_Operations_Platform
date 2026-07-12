import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne, runSql, generateTripNumber, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const search = url.searchParams.get('search');

    let sql = `SELECT t.*, v.registration_number as vehicle_reg, v.name_model, d.name as driver_name
               FROM trips t
               LEFT JOIN vehicles v ON t.vehicle_id = v.id
               LEFT JOIN drivers d ON t.driver_id = d.id WHERE 1=1`;
    const params = [];

    if (status) { sql += ' AND t.status = ?'; params.push(status); }
    if (search) {
      sql += ' AND (t.trip_number LIKE ? OR t.source LIKE ? OR t.destination LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    sql += ' ORDER BY t.created_at DESC';

    const trips = queryAll(db, sql, params);
    return NextResponse.json({ trips });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const body = await request.json();
    const { source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue } = body;

    if (!source || !destination || !vehicle_id || !driver_id || !cargo_weight || !planned_distance) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }

    // Validate vehicle
    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [vehicle_id]);
    if (!vehicle) return NextResponse.json({ error: 'Vehicle not found' }, { status: 404 });
    if (vehicle.status !== 'Available') return NextResponse.json({ error: `Vehicle is not available (${vehicle.status})` }, { status: 400 });
    if (parseFloat(cargo_weight) > parseFloat(vehicle.max_load_capacity)) {
      return NextResponse.json({ error: `Cargo weight (${cargo_weight} kg) exceeds vehicle capacity (${vehicle.max_load_capacity} kg)` }, { status: 400 });
    }

    // Validate driver
    const driver = queryOne(db, 'SELECT * FROM drivers WHERE id = ?', [driver_id]);
    if (!driver) return NextResponse.json({ error: 'Driver not found' }, { status: 404 });
    if (driver.status === 'Suspended') return NextResponse.json({ error: 'Driver is suspended' }, { status: 400 });
    if (driver.status !== 'Available') return NextResponse.json({ error: `Driver is not available (${driver.status})` }, { status: 400 });
    const today = new Date().toISOString().split('T')[0];
    if (driver.license_expiry < today) {
      return NextResponse.json({ error: `Driver license expired on ${driver.license_expiry}` }, { status: 400 });
    }

    const tripNumber = generateTripNumber(db);
    const result = runSql(db,
      `INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Draft')`,
      [tripNumber, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, revenue || 0]
    );

    const trip = queryOne(db, 'SELECT * FROM trips WHERE id = ?', [result.lastId]);
    return NextResponse.json({ trip }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

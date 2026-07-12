import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const url = new URL(request.url);
    const vehicle_id = url.searchParams.get('vehicle_id');

    let sql = `SELECT f.*, v.registration_number as vehicle_reg, v.name_model, t.trip_number
               FROM fuel_logs f
               LEFT JOIN vehicles v ON f.vehicle_id = v.id
               LEFT JOIN trips t ON f.trip_id = t.id WHERE 1=1`;
    const params = [];
    if (vehicle_id) { sql += ' AND f.vehicle_id = ?'; params.push(vehicle_id); }
    sql += ' ORDER BY f.date DESC';
    const fuelLogs = queryAll(db, sql, params);
    return NextResponse.json({ fuelLogs });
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
    const { vehicle_id, trip_id, liters, cost, date } = body;
    if (!vehicle_id || !liters || !cost || !date) {
      return NextResponse.json({ error: 'Required: vehicle_id, liters, cost, date' }, { status: 400 });
    }
    const result = runSql(db,
      'INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)',
      [vehicle_id, trip_id || null, liters, cost, date]
    );
    persistDb();
    const log = queryOne(db, 'SELECT * FROM fuel_logs WHERE id = ?', [result.lastId]);
    return NextResponse.json({ fuelLog: log }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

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
    const type = url.searchParams.get('type');

    let sql = `SELECT e.*, v.registration_number as vehicle_reg, v.name_model, t.trip_number
               FROM expenses e
               LEFT JOIN vehicles v ON e.vehicle_id = v.id
               LEFT JOIN trips t ON e.trip_id = t.id WHERE 1=1`;
    const params = [];
    if (vehicle_id) { sql += ' AND e.vehicle_id = ?'; params.push(vehicle_id); }
    if (type) { sql += ' AND e.type = ?'; params.push(type); }
    sql += ' ORDER BY e.date DESC';
    const expenses = queryAll(db, sql, params);
    return NextResponse.json({ expenses });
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
    const { vehicle_id, trip_id, type, description, amount, date } = body;
    if (!vehicle_id || !type || !amount || !date) {
      return NextResponse.json({ error: 'Required: vehicle_id, type, amount, date' }, { status: 400 });
    }
    const result = runSql(db,
      'INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)',
      [vehicle_id, trip_id || null, type, description || '', amount, date]
    );
    persistDb();
    const expense = queryOne(db, 'SELECT * FROM expenses WHERE id = ?', [result.lastId]);
    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

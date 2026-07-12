import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const vehicle_id = url.searchParams.get('vehicle_id');
    const search = url.searchParams.get('search');

    let sql = `SELECT m.*, v.registration_number as vehicle_reg, v.name_model
               FROM maintenance_logs m LEFT JOIN vehicles v ON m.vehicle_id = v.id WHERE 1=1`;
    const params = [];
    if (status) { sql += ' AND m.status = ?'; params.push(status); }
    if (vehicle_id) { sql += ' AND m.vehicle_id = ?'; params.push(vehicle_id); }
    if (search) { sql += ' AND (v.registration_number LIKE ? OR m.type LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    sql += ' ORDER BY m.created_at DESC';
    const maintenance = queryAll(db, sql, params);
    return NextResponse.json({ maintenance });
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
    const { vehicle_id, type, description, cost } = body;
    if (!vehicle_id || !type) return NextResponse.json({ error: 'vehicle_id and type required' }, { status: 400 });

    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [vehicle_id]);
    if (!vehicle) return NextResponse.json({ error: 'Vehicle not found' }, { status: 404 });

    const result = runSql(db,
      'INSERT INTO maintenance_logs (vehicle_id, type, description, cost, status) VALUES (?, ?, ?, ?, ?)',
      [vehicle_id, type, description || '', cost || 0, 'Open']
    );

    // Auto-set vehicle to In Shop
    runSql(db, "UPDATE vehicles SET status = 'In Shop' WHERE id = ?", [vehicle_id]);
    persistDb();

    const record = queryOne(db, 'SELECT * FROM maintenance_logs WHERE id = ?', [result.lastId]);
    return NextResponse.json({ maintenance: record }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const status = url.searchParams.get('status');
    const region = url.searchParams.get('region');
    const search = url.searchParams.get('search');

    let sql = 'SELECT * FROM vehicles WHERE 1=1';
    const params = [];
    if (type) { sql += ' AND type = ?'; params.push(type); }
    if (status) { sql += ' AND status = ?'; params.push(status); }
    if (region) { sql += ' AND region = ?'; params.push(region); }
    if (search) { sql += ' AND (registration_number LIKE ? OR name_model LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    sql += ' ORDER BY created_at DESC';

    const vehicles = queryAll(db, sql, params);
    return NextResponse.json({ vehicles });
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
    const { registration_number, name_model, type, max_load_capacity, odometer, acquisition_cost, status, region } = body;

    if (!registration_number || !name_model || !type || !max_load_capacity) {
      return NextResponse.json({ error: 'Required fields: registration_number, name_model, type, max_load_capacity' }, { status: 400 });
    }

    // Check unique registration
    const existing = queryOne(db, 'SELECT id FROM vehicles WHERE registration_number = ?', [registration_number]);
    if (existing) return NextResponse.json({ error: 'Registration number already exists' }, { status: 409 });

    const result = runSql(db,
      'INSERT INTO vehicles (registration_number, name_model, type, max_load_capacity, odometer, acquisition_cost, status, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [registration_number, name_model, type, max_load_capacity, odometer || 0, acquisition_cost || 0, status || 'Available', region || 'Default']
    );

    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [result.lastId]);
    return NextResponse.json({ vehicle }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

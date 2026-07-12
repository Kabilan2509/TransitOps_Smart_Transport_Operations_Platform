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
    const search = url.searchParams.get('search');
    const license_category = url.searchParams.get('license_category');

    let sql = 'SELECT * FROM drivers WHERE 1=1';
    const params = [];
    if (status) { sql += ' AND status = ?'; params.push(status); }
    if (license_category) { sql += ' AND license_category = ?'; params.push(license_category); }
    if (search) { sql += ' AND (name LIKE ? OR license_number LIKE ? OR contact_number LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    sql += ' ORDER BY created_at DESC';
    const drivers = queryAll(db, sql, params);
    return NextResponse.json({ drivers });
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
    const { name, license_number, license_category, license_expiry, contact_number, safety_score, status } = body;

    if (!name || !license_number || !license_category || !license_expiry || !contact_number) {
      return NextResponse.json({ error: 'Required: name, license_number, license_category, license_expiry, contact_number' }, { status: 400 });
    }

    const existing = queryOne(db, 'SELECT id FROM drivers WHERE license_number = ?', [license_number]);
    if (existing) return NextResponse.json({ error: 'License number already exists' }, { status: 409 });

    const result = runSql(db,
      'INSERT INTO drivers (name, license_number, license_category, license_expiry, contact_number, safety_score, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, license_number, license_category, license_expiry, contact_number, safety_score || 100, status || 'Available']
    );
    const driver = queryOne(db, 'SELECT * FROM drivers WHERE id = ?', [result.lastId]);
    return NextResponse.json({ driver }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
const { getDb, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const driver = queryOne(db, 'SELECT * FROM drivers WHERE id = ?', [params.id]);
    if (!driver) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ driver });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM drivers WHERE id = ?', [params.id]);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await request.json();
    if (body.license_number && body.license_number !== existing.license_number) {
      const dup = queryOne(db, 'SELECT id FROM drivers WHERE license_number = ? AND id != ?', [body.license_number, params.id]);
      if (dup) return NextResponse.json({ error: 'License number already exists' }, { status: 409 });
    }

    const fields = ['name', 'license_number', 'license_category', 'license_expiry', 'contact_number', 'safety_score', 'status'];
    let sets = [], vals = [];
    for (const f of fields) {
      if (body[f] !== undefined) { sets.push(`${f} = ?`); vals.push(body[f]); }
    }
    if (sets.length === 0) return NextResponse.json({ error: 'No fields' }, { status: 400 });
    vals.push(params.id);
    runSql(db, `UPDATE drivers SET ${sets.join(', ')} WHERE id = ?`, vals);
    persistDb();
    const driver = queryOne(db, 'SELECT * FROM drivers WHERE id = ?', [params.id]);
    return NextResponse.json({ driver });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const driver = queryOne(db, 'SELECT * FROM drivers WHERE id = ?', [params.id]);
    if (!driver) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (driver.status === 'On Trip') return NextResponse.json({ error: 'Cannot delete driver on trip' }, { status: 400 });
    runSql(db, 'DELETE FROM drivers WHERE id = ?', [params.id]);
    persistDb();
    return NextResponse.json({ message: 'Deleted' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

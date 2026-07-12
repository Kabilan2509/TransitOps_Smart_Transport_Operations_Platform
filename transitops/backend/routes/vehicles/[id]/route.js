import { NextResponse } from 'next/server';
const { getDb, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [params.id]);
    if (!vehicle) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ vehicle });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [params.id]);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await request.json();
    // Check unique registration if changed
    if (body.registration_number && body.registration_number !== existing.registration_number) {
      const dup = queryOne(db, 'SELECT id FROM vehicles WHERE registration_number = ? AND id != ?', [body.registration_number, params.id]);
      if (dup) return NextResponse.json({ error: 'Registration number already exists' }, { status: 409 });
    }

    const fields = ['registration_number', 'name_model', 'type', 'max_load_capacity', 'odometer', 'acquisition_cost', 'status', 'region'];
    let sets = [], vals = [];
    for (const f of fields) {
      if (body[f] !== undefined) { sets.push(`${f} = ?`); vals.push(body[f]); }
    }
    if (sets.length === 0) return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    vals.push(params.id);
    runSql(db, `UPDATE vehicles SET ${sets.join(', ')} WHERE id = ?`, vals);
    persistDb();
    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [params.id]);
    return NextResponse.json({ vehicle });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [params.id]);
    if (!vehicle) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (vehicle.status === 'On Trip') return NextResponse.json({ error: 'Cannot delete vehicle on trip' }, { status: 400 });

    runSql(db, 'DELETE FROM vehicles WHERE id = ?', [params.id]);
    persistDb();
    return NextResponse.json({ message: 'Deleted' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

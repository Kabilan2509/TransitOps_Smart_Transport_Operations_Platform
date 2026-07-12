import { NextResponse } from 'next/server';
const { getDb, queryOne, queryAll, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const record = queryOne(db,
      `SELECT m.*, v.registration_number as vehicle_reg, v.name_model
       FROM maintenance_logs m LEFT JOIN vehicles v ON m.vehicle_id = v.id WHERE m.id = ?`, [params.id]);
    if (!record) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ maintenance: record });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM maintenance_logs WHERE id = ?', [params.id]);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await request.json();
    const now = new Date().toISOString();

    // Close maintenance
    if (body.status === 'Closed' && existing.status !== 'Closed') {
      runSql(db, "UPDATE maintenance_logs SET status = 'Closed', closed_at = ? WHERE id = ?", [now, params.id]);

      // Restore vehicle to Available (unless Retired)
      const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [existing.vehicle_id]);
      if (vehicle && vehicle.status !== 'Retired') {
        // Check if there are other open maintenance records for this vehicle
        const otherOpen = queryOne(db,
          "SELECT id FROM maintenance_logs WHERE vehicle_id = ? AND status != 'Closed' AND id != ?",
          [existing.vehicle_id, params.id]);
        if (!otherOpen) {
          runSql(db, "UPDATE vehicles SET status = 'Available' WHERE id = ?", [existing.vehicle_id]);
        }
      }
      persistDb();
      const record = queryOne(db, 'SELECT * FROM maintenance_logs WHERE id = ?', [params.id]);
      return NextResponse.json({ maintenance: record });
    }

    // Update other fields
    const fields = ['type', 'description', 'cost', 'status'];
    let sets = [], vals = [];
    for (const f of fields) {
      if (body[f] !== undefined) { sets.push(`${f} = ?`); vals.push(body[f]); }
    }
    if (sets.length === 0) return NextResponse.json({ error: 'No fields' }, { status: 400 });
    vals.push(params.id);
    runSql(db, `UPDATE maintenance_logs SET ${sets.join(', ')} WHERE id = ?`, vals);
    persistDb();
    const record = queryOne(db, 'SELECT * FROM maintenance_logs WHERE id = ?', [params.id]);
    return NextResponse.json({ maintenance: record });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

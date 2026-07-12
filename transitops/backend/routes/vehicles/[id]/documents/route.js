import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [params.id]);
    if (!vehicle) return NextResponse.json({ error: 'Vehicle not found' }, { status: 404 });

    const documents = queryAll(
      db,
      'SELECT * FROM vehicle_documents WHERE vehicle_id = ? ORDER BY created_at DESC',
      [params.id]
    );
    return NextResponse.json({ vehicle, documents });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [params.id]);
    if (!vehicle) return NextResponse.json({ error: 'Vehicle not found' }, { status: 404 });

    const body = await request.json();
    const { document_name, document_type, expiry_date, reference_url, notes } = body;

    if (!document_name || !document_type) {
      return NextResponse.json({ error: 'document_name and document_type are required' }, { status: 400 });
    }

    const result = runSql(
      db,
      `INSERT INTO vehicle_documents (vehicle_id, document_name, document_type, expiry_date, reference_url, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [params.id, document_name, document_type, expiry_date || null, reference_url || '', notes || '']
    );

    persistDb();
    const document = queryOne(db, 'SELECT * FROM vehicle_documents WHERE id = ?', [result.lastId]);
    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

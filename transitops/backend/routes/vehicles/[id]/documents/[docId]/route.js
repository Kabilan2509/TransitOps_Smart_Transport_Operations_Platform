import { NextResponse } from 'next/server';
const { getDb, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function DELETE(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const document = queryOne(
      db,
      'SELECT * FROM vehicle_documents WHERE id = ? AND vehicle_id = ?',
      [params.docId, params.id]
    );
    if (!document) return NextResponse.json({ error: 'Document not found' }, { status: 404 });

    runSql(db, 'DELETE FROM vehicle_documents WHERE id = ?', [params.docId]);
    persistDb();
    return NextResponse.json({ message: 'Document deleted' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

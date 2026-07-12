import { NextResponse } from 'next/server';
const { getDb, queryOne } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = await getDb();

    const fullUser = queryOne(
      db,
      'SELECT id, email, name, role, status, created_at, updated_at FROM users WHERE id = ?',
      [user.id]
    );

    if (!fullUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ user: fullUser });
  } catch (error) {
    console.error('Auth me error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

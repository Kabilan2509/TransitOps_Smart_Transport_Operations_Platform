import { NextResponse } from 'next/server';
const { getDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');
const { getDashboardData, getDashboardFilters } = require('@/lib/services/dashboard');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const filters = getDashboardFilters(new URL(request.url).searchParams);
    return NextResponse.json(getDashboardData(db, filters, user));
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

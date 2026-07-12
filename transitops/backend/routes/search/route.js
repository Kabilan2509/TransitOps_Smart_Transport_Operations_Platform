import { NextResponse } from 'next/server';
const { getDb, queryAll } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const url = new URL(request.url);
    const query = (url.searchParams.get('q') || '').trim();
    if (!query) return NextResponse.json({ query: '', results: [] });

    const db = await getDb();
    const like = `%${query}%`;

    const vehicles = queryAll(
      db,
      `SELECT id, registration_number, name_model, status, region
       FROM vehicles
       WHERE registration_number LIKE ? OR name_model LIKE ? OR region LIKE ?
       ORDER BY registration_number
       LIMIT 5`,
      [like, like, like]
    ).map((vehicle) => ({
      id: `vehicle-${vehicle.id}`,
      type: 'Vehicle',
      title: `${vehicle.registration_number} • ${vehicle.name_model}`,
      subtitle: `${vehicle.status} • ${vehicle.region}`,
      href: '/vehicles',
    }));

    const drivers = queryAll(
      db,
      `SELECT id, name, license_number, status, license_expiry
       FROM drivers
       WHERE name LIKE ? OR license_number LIKE ?
       ORDER BY name
       LIMIT 5`,
      [like, like]
    ).map((driver) => ({
      id: `driver-${driver.id}`,
      type: 'Driver',
      title: `${driver.name} • ${driver.license_number}`,
      subtitle: `${driver.status} • expires ${driver.license_expiry}`,
      href: '/drivers',
    }));

    const trips = queryAll(
      db,
      `SELECT id, trip_number, source, destination, status
       FROM trips
       WHERE trip_number LIKE ? OR source LIKE ? OR destination LIKE ?
       ORDER BY created_at DESC
       LIMIT 5`,
      [like, like, like]
    ).map((trip) => ({
      id: `trip-${trip.id}`,
      type: 'Trip',
      title: `${trip.trip_number} • ${trip.source} to ${trip.destination}`,
      subtitle: trip.status,
      href: '/trips',
    }));

    const maintenance = queryAll(
      db,
      `SELECT m.id, m.type, m.status, v.registration_number
       FROM maintenance_logs m
       JOIN vehicles v ON v.id = m.vehicle_id
       WHERE m.type LIKE ? OR v.registration_number LIKE ?
       ORDER BY m.created_at DESC
       LIMIT 5`,
      [like, like]
    ).map((entry) => ({
      id: `maintenance-${entry.id}`,
      type: 'Maintenance',
      title: `${entry.registration_number} • ${entry.type}`,
      subtitle: entry.status,
      href: '/maintenance',
    }));

    return NextResponse.json({
      query,
      results: [...vehicles, ...drivers, ...trips, ...maintenance].slice(0, 12),
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

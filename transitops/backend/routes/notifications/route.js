import { NextResponse } from 'next/server';
const { getDb, queryAll } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const notifications = [];

    const expiringDrivers = queryAll(
      db,
      `SELECT id, name, license_expiry,
              CAST(julianday(license_expiry) - julianday('now') AS INTEGER) as days_until_expiry
       FROM drivers
       WHERE julianday(license_expiry) - julianday('now') <= 30
       ORDER BY license_expiry ASC
       LIMIT 5`
    );

    expiringDrivers.forEach((driver) => {
      notifications.push({
        id: `license-${driver.id}`,
        type: driver.days_until_expiry < 0 ? 'danger' : 'warning',
        title: driver.days_until_expiry < 0 ? 'Driver license expired' : 'Driver license expiring soon',
        message: `${driver.name} license ${driver.days_until_expiry < 0 ? `expired on ${driver.license_expiry}` : `expires on ${driver.license_expiry}`}.`,
        meta: 'Compliance',
        createdAt: driver.license_expiry,
      });
    });

    const maintenanceAlerts = queryAll(
      db,
      `SELECT m.id, m.type, m.status, v.registration_number
       FROM maintenance_logs m
       JOIN vehicles v ON v.id = m.vehicle_id
       WHERE m.status IN ('Open', 'In Progress')
       ORDER BY m.created_at DESC
       LIMIT 5`
    );

    maintenanceAlerts.forEach((entry) => {
      notifications.push({
        id: `maintenance-${entry.id}`,
        type: 'danger',
        title: 'Vehicle blocked by maintenance',
        message: `${entry.registration_number} is in ${entry.status} for ${entry.type}.`,
        meta: 'Maintenance',
        createdAt: new Date().toISOString(),
      });
    });

    const draftTrips = queryAll(
      db,
      `SELECT id, trip_number, source, destination, created_at
       FROM trips
       WHERE status = 'Draft'
       ORDER BY created_at DESC
       LIMIT 5`
    );

    draftTrips.forEach((trip) => {
      notifications.push({
        id: `trip-${trip.id}`,
        type: 'info',
        title: 'Trip awaiting dispatch',
        message: `${trip.trip_number} from ${trip.source} to ${trip.destination} is still in draft.`,
        meta: 'Dispatch',
        createdAt: trip.created_at,
      });
    });

    const reminderHistory = queryAll(
      db,
      `SELECT lr.id, lr.subject, lr.recipient_email, lr.sent_at, d.name as driver_name
       FROM license_reminders lr
       JOIN drivers d ON d.id = lr.driver_id
       ORDER BY lr.sent_at DESC
       LIMIT 3`
    );

    reminderHistory.forEach((reminder) => {
      notifications.push({
        id: `reminder-${reminder.id}`,
        type: 'success',
        title: 'Reminder sent',
        message: `${reminder.subject} to ${reminder.recipient_email}.`,
        meta: reminder.driver_name,
        createdAt: reminder.sent_at,
      });
    });

    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return NextResponse.json({
      notifications: notifications.slice(0, 12),
      unreadCount: notifications.length,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

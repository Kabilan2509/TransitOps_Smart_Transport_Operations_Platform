import { NextResponse } from 'next/server';
const { getDb, queryAll, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const expiringDrivers = queryAll(
      db,
      `SELECT d.*, CAST(julianday(d.license_expiry) - julianday('now') AS INTEGER) as days_until_expiry
       FROM drivers d
       WHERE julianday(d.license_expiry) - julianday('now') <= 30
       ORDER BY d.license_expiry ASC`
    );

    const reminders = queryAll(
      db,
      `SELECT lr.*, d.name as driver_name, d.license_number
       FROM license_reminders lr
       JOIN drivers d ON d.id = lr.driver_id
       ORDER BY lr.sent_at DESC
       LIMIT 20`
    );

    return NextResponse.json({ expiringDrivers, reminders });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const db = await getDb();
    const body = await request.json().catch(() => ({}));
    const requestedDriverIds = Array.isArray(body.driverIds) ? body.driverIds : null;
    const recipientEmail = body.recipientEmail || user.email || 'safety@transitops.com';

    let drivers = queryAll(
      db,
      `SELECT d.*, CAST(julianday(d.license_expiry) - julianday('now') AS INTEGER) as days_until_expiry
       FROM drivers d
       WHERE julianday(d.license_expiry) - julianday('now') <= 30
       ORDER BY d.license_expiry ASC`
    );

    if (requestedDriverIds?.length) {
      const driverIdSet = new Set(requestedDriverIds.map((id) => String(id)));
      drivers = drivers.filter((driver) => driverIdSet.has(String(driver.id)));
    }

    if (drivers.length === 0) {
      return NextResponse.json({ error: 'No expiring drivers found for reminders' }, { status: 400 });
    }

    const created = [];
    drivers.forEach((driver) => {
      const subject = driver.days_until_expiry < 0
        ? `Urgent: ${driver.name} license expired`
        : `Reminder: ${driver.name} license expires in ${driver.days_until_expiry} day(s)`;
      const message = driver.days_until_expiry < 0
        ? `${driver.name} (${driver.license_number}) license expired on ${driver.license_expiry}. Immediate compliance action required.`
        : `${driver.name} (${driver.license_number}) license expires on ${driver.license_expiry}. Renew before assigning new trips.`;

      const result = runSql(
        db,
        `INSERT INTO license_reminders (driver_id, reminder_type, recipient_email, subject, message, status)
         VALUES (?, 'license_expiry', ?, ?, ?, 'Sent')`,
        [driver.id, recipientEmail, subject, message]
      );
      created.push(queryOne(db, 'SELECT * FROM license_reminders WHERE id = ?', [result.lastId]));
    });

    persistDb();
    return NextResponse.json({ reminders: created, message: `${created.length} reminder(s) logged as sent` }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

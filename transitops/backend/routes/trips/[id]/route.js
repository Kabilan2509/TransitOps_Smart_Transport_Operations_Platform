import { NextResponse } from 'next/server';
const { getDb, queryOne, runSql, persistDb } = require('@/lib/db/index');
const { getCurrentUser } = require('@/lib/auth');

export async function GET(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = params;
    const db = await getDb();
    const trip = queryOne(db,
      `SELECT t.*, v.registration_number as vehicle_reg, v.name_model, d.name as driver_name
       FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id LEFT JOIN drivers d ON t.driver_id = d.id
       WHERE t.id = ?`, [id]);

    if (!trip) return NextResponse.json({ error: 'Trip not found' }, { status: 404 });
    return NextResponse.json({ trip });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const user = getCurrentUser(request);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = params;
    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM trips WHERE id = ?', [id]);
    if (!existing) return NextResponse.json({ error: 'Trip not found' }, { status: 404 });

    const body = await request.json();
    const now = new Date().toISOString();

    // Handle status transitions
    if (body.status && body.status !== existing.status) {
      const transitions = { Draft: ['Dispatched', 'Cancelled'], Dispatched: ['Completed', 'Cancelled'] };
      const allowed = transitions[existing.status];
      if (!allowed || !allowed.includes(body.status)) {
        return NextResponse.json({ error: `Invalid transition: ${existing.status} → ${body.status}` }, { status: 400 });
      }

      // Draft → Dispatched
      if (existing.status === 'Draft' && body.status === 'Dispatched') {
        // Re-validate vehicle and driver availability
        const vehicle = queryOne(db, 'SELECT * FROM vehicles WHERE id = ?', [existing.vehicle_id]);
        const driver = queryOne(db, 'SELECT * FROM drivers WHERE id = ?', [existing.driver_id]);
        if (!vehicle || !driver) {
          return NextResponse.json({ error: 'Trip assignment is incomplete' }, { status: 400 });
        }

        const validation = validateTripAssignment({ vehicle, driver, cargo_weight: existing.cargo_weight });
        if (!validation.valid) {
          return NextResponse.json({
            error: validation.reasons[0],
            details: validation.reasons,
          }, { status: 400 });
        }

        runSql(db, "UPDATE vehicles SET status = 'On Trip' WHERE id = ?", [existing.vehicle_id]);
        runSql(db, "UPDATE drivers SET status = 'On Trip' WHERE id = ?", [existing.driver_id]);
        runSql(db, "UPDATE trips SET status = 'Dispatched', dispatched_at = ? WHERE id = ?", [now, id]);
      }

      // Dispatched → Completed
      else if (existing.status === 'Dispatched' && body.status === 'Completed') {
        runSql(db, "UPDATE vehicles SET status = 'Available' WHERE id = ?", [existing.vehicle_id]);
        runSql(db, "UPDATE drivers SET status = 'Available' WHERE id = ?", [existing.driver_id]);

        // Update odometer if actual_distance provided
        if (body.actual_distance) {
          const vehicle = queryOne(db, 'SELECT odometer FROM vehicles WHERE id = ?', [existing.vehicle_id]);
          const newOdometer = (parseFloat(vehicle?.odometer) || 0) + parseFloat(body.actual_distance);
          runSql(db, 'UPDATE vehicles SET odometer = ? WHERE id = ?', [newOdometer, existing.vehicle_id]);
        }

        runSql(db,
          `UPDATE trips SET status = 'Completed', completed_at = ?,
           actual_distance = COALESCE(?, actual_distance),
           fuel_consumed = COALESCE(?, fuel_consumed),
           revenue = COALESCE(?, revenue)
           WHERE id = ?`,
          [now, body.actual_distance || null, body.fuel_consumed || null, body.revenue || null, id]
        );

        // Auto-create fuel log if fuel_consumed provided
        if (body.fuel_consumed && body.actual_distance) {
          const fuelCost = parseFloat(body.fuel_consumed) * 100; // estimate ₹100/L
          runSql(db,
            'INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)',
            [existing.vehicle_id, id, body.fuel_consumed, fuelCost, now.split('T')[0]]
          );
        }
      }

      // Dispatched → Cancelled
      else if (existing.status === 'Dispatched' && body.status === 'Cancelled') {
        runSql(db, "UPDATE vehicles SET status = 'Available' WHERE id = ?", [existing.vehicle_id]);
        runSql(db, "UPDATE drivers SET status = 'Available' WHERE id = ?", [existing.driver_id]);
        runSql(db, "UPDATE trips SET status = 'Cancelled' WHERE id = ?", [id]);
      }

      // Draft → Cancelled
      else if (existing.status === 'Draft' && body.status === 'Cancelled') {
        runSql(db, "UPDATE trips SET status = 'Cancelled' WHERE id = ?", [id]);
      }

      persistDb();
      const trip = queryOne(db,
        `SELECT t.*, v.registration_number as vehicle_reg, v.name_model, d.name as driver_name
         FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id LEFT JOIN drivers d ON t.driver_id = d.id
         WHERE t.id = ?`, [id]);
      return NextResponse.json({ trip });
    }

    // Non-status updates (only for Draft)
    if (existing.status !== 'Draft') {
      return NextResponse.json({ error: 'Only Draft trips can be edited' }, { status: 400 });
    }

    const updateFields = ['source', 'destination', 'vehicle_id', 'driver_id', 'cargo_weight', 'planned_distance', 'revenue'];
    let sets = [], vals = [];
    for (const f of updateFields) {
      if (body[f] !== undefined) { sets.push(`${f} = ?`); vals.push(body[f]); }
    }
    if (sets.length === 0) return NextResponse.json({ error: 'No fields to update' }, { status: 400 });

    vals.push(id);
    runSql(db, `UPDATE trips SET ${sets.join(', ')} WHERE id = ?`, vals);
    persistDb();

    const trip = queryOne(db,
      `SELECT t.*, v.registration_number as vehicle_reg, v.name_model, d.name as driver_name
       FROM trips t LEFT JOIN vehicles v ON t.vehicle_id = v.id LEFT JOIN drivers d ON t.driver_id = d.id
       WHERE t.id = ?`, [id]);
    return NextResponse.json({ trip });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

function validateTripAssignment({ vehicle, driver, cargo_weight }) {
  const reasons = [];
  const today = new Date().toISOString().split('T')[0];

  if (vehicle.status === 'Retired') {
    reasons.push('Assigned vehicle is retired and cannot be dispatched.');
  } else if (vehicle.status === 'In Shop') {
    reasons.push('Assigned vehicle is currently in maintenance.');
  } else if (vehicle.status !== 'Available') {
    reasons.push(`Assigned vehicle is currently ${vehicle.status}.`);
  }

  if (parseFloat(cargo_weight) > parseFloat(vehicle.max_load_capacity)) {
    reasons.push(`Trip cargo weight of ${cargo_weight} kg exceeds vehicle capacity of ${vehicle.max_load_capacity} kg.`);
  }

  if (driver.status === 'Suspended') {
    reasons.push('Assigned driver is suspended and cannot be dispatched.');
  } else if (driver.status !== 'Available') {
    reasons.push(`Assigned driver is currently ${driver.status}.`);
  }

  if (driver.license_expiry < today) {
    reasons.push(`Assigned driver license expired on ${driver.license_expiry}.`);
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}

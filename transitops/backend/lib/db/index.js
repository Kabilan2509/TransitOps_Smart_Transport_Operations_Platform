// Use the pure-JS (ASM.js) build of sql.js — no WASM needed
const initSqlJs = require('sql.js/dist/sql-asm.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(process.cwd(), 'transitops.db');

let dbInstance = null;
let SQL = null;

async function getDb() {
  if (dbInstance) {
    initializeDatabase(dbInstance);
    saveDb(dbInstance);
    return dbInstance;
  }

  if (!SQL) {
    SQL = await initSqlJs();
  }

  let db;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run('PRAGMA foreign_keys = ON');
  initializeDatabase(db);
  saveDb(db);

  dbInstance = db;
  return db;
}

function saveDb(db) {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

function persistDb() {
  if (dbInstance) {
    saveDb(dbInstance);
  }
}

function initializeDatabase(db) {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('fleet_manager','driver','safety_officer','financial_analyst')),
      status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Inactive')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  migrateUsersSchema(db);

  db.run(`
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_number TEXT UNIQUE NOT NULL,
      name_model TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('Truck','Van','SUV','Bus','Pickup','Sedan')),
      max_load_capacity REAL NOT NULL,
      odometer REAL NOT NULL DEFAULT 0,
      acquisition_cost REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available','On Trip','In Shop','Retired')),
      region TEXT NOT NULL DEFAULT 'Default',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS drivers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      license_number TEXT UNIQUE NOT NULL,
      license_category TEXT NOT NULL CHECK(license_category IN ('A','B','C','D','E','CE','DE')),
      license_expiry DATE NOT NULL,
      contact_number TEXT NOT NULL,
      safety_score REAL NOT NULL DEFAULT 100.0,
      status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available','On Trip','Off Duty','Suspended')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS trips (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trip_number TEXT UNIQUE NOT NULL,
      source TEXT NOT NULL,
      destination TEXT NOT NULL,
      vehicle_id INTEGER NOT NULL,
      driver_id INTEGER NOT NULL,
      cargo_weight REAL NOT NULL,
      planned_distance REAL NOT NULL,
      actual_distance REAL DEFAULT NULL,
      fuel_consumed REAL DEFAULT NULL,
      revenue REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Draft' CHECK(status IN ('Draft','Dispatched','Completed','Cancelled')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      dispatched_at DATETIME DEFAULT NULL,
      completed_at DATETIME DEFAULT NULL,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (driver_id) REFERENCES drivers(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS maintenance_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      cost REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open','In Progress','Closed')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      closed_at DATETIME DEFAULT NULL,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS fuel_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      trip_id INTEGER DEFAULT NULL,
      liters REAL NOT NULL,
      cost REAL NOT NULL,
      date DATE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (trip_id) REFERENCES trips(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      trip_id INTEGER DEFAULT NULL,
      type TEXT NOT NULL CHECK(type IN ('Fuel','Toll','Maintenance','Insurance','Parking','Fine','Other')),
      description TEXT,
      amount REAL NOT NULL,
      date DATE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
      FOREIGN KEY (trip_id) REFERENCES trips(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS vehicle_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      document_name TEXT NOT NULL,
      document_type TEXT NOT NULL,
      expiry_date DATE DEFAULT NULL,
      reference_url TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS license_reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      driver_id INTEGER NOT NULL,
      reminder_type TEXT NOT NULL DEFAULT 'license_expiry',
      recipient_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Sent' CHECK(status IN ('Sent', 'Queued', 'Failed')),
      sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (driver_id) REFERENCES drivers(id)
    )
  `);

  // Check if seed needed
  const result = db.exec('SELECT COUNT(*) as count FROM users');
  const count = result.length > 0 ? result[0].values[0][0] : 0;
  if (count === 0) {
    seedDatabase(db);
  }

  ensureDemoData(db);
}

function migrateUsersSchema(db) {
  const columns = queryAll(db, 'PRAGMA table_info(users)');
  const columnNames = new Set(columns.map((column) => column.name));

  if (!columnNames.has('status')) {
    db.run("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Inactive'))");
  }

  if (!columnNames.has('updated_at')) {
    db.run('ALTER TABLE users ADD COLUMN updated_at DATETIME');
    db.run('UPDATE users SET updated_at = created_at WHERE updated_at IS NULL');
  }

  db.run(`
    CREATE TRIGGER IF NOT EXISTS users_set_updated_at_on_insert
    AFTER INSERT ON users
    FOR EACH ROW
    WHEN NEW.updated_at IS NULL
    BEGIN
      UPDATE users
      SET updated_at = COALESCE(NEW.created_at, CURRENT_TIMESTAMP)
      WHERE id = NEW.id;
    END;
  `);
}

function seedDatabase(db) {
  const salt = bcrypt.genSaltSync(10);

  // Users
  db.run("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
    ['Rajesh Kumar', 'admin@transitops.com', bcrypt.hashSync('admin123', salt), 'fleet_manager']);
  db.run("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
    ['Amit Singh', 'driver@transitops.com', bcrypt.hashSync('driver123', salt), 'driver']);
  db.run("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
    ['Priya Sharma', 'safety@transitops.com', bcrypt.hashSync('safety123', salt), 'safety_officer']);
  db.run("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
    ['Neha Patel', 'finance@transitops.com', bcrypt.hashSync('finance123', salt), 'financial_analyst']);

  // Vehicles
  const vehicles = [
    ['TN-01-AB-1234', 'Tata Ace Gold', 'Truck', 1000, 45230, 850000, 'Available', 'South'],
    ['KA-05-CD-5678', 'Mahindra Bolero Pickup', 'Pickup', 1500, 32100, 950000, 'Available', 'South'],
    ['MH-12-EF-9012', 'Ashok Leyland Dost', 'Van', 1250, 67500, 720000, 'Available', 'West'],
    ['DL-08-GH-3456', 'Eicher Pro 2049', 'Truck', 5000, 120300, 1800000, 'On Trip', 'North'],
    ['GJ-06-IJ-7890', 'Force Traveller', 'Bus', 3000, 89200, 1500000, 'In Shop', 'West'],
    ['RJ-14-KL-2345', 'Tata 407', 'Truck', 3500, 54600, 1100000, 'Available', 'North'],
    ['AP-09-MN-6789', 'Maruti Suzuki Eeco', 'Van', 500, 28700, 450000, 'Available', 'South'],
    ['UP-32-OP-0123', 'BharatBenz 1015R', 'Truck', 8000, 156800, 2500000, 'Retired', 'North'],
  ];
  vehicles.forEach(v => {
    db.run("INSERT INTO vehicles (registration_number, name_model, type, max_load_capacity, odometer, acquisition_cost, status, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", v);
  });

  // Drivers
  const drivers = [
    ['Suresh Reddy', 'DL-2024-001234', 'CE', '2027-06-15', '9876543210', 92.5, 'Available'],
    ['Mohammed Iqbal', 'DL-2023-005678', 'C', '2026-12-30', '9876543211', 88.0, 'On Trip'],
    ['Vikram Yadav', 'DL-2024-009012', 'DE', '2027-03-20', '9876543212', 95.0, 'Available'],
    ['Ravi Shankar', 'DL-2022-003456', 'C', '2026-08-10', '9876543213', 78.5, 'Available'],
    ['Deepak Joshi', 'DL-2024-007890', 'B', '2025-01-15', '9876543214', 65.0, 'Suspended'],
    ['Arjun Nair', 'DL-2024-002345', 'CE', '2027-09-25', '9876543215', 97.5, 'Off Duty'],
  ];
  drivers.forEach(d => {
    db.run("INSERT INTO drivers (name, license_number, license_category, license_expiry, contact_number, safety_score, status) VALUES (?, ?, ?, ?, ?, ?, ?)", d);
  });

  // Trips
  db.run("INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, fuel_consumed, revenue, status, dispatched_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ['TRP-001', 'Mumbai', 'Pune', 3, 1, 800, 150, 148, 22.5, 15000, 'Completed', '2026-06-01 08:00:00', '2026-06-01 16:00:00']);
  db.run("INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, fuel_consumed, revenue, status, dispatched_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ['TRP-002', 'Delhi', 'Jaipur', 6, 3, 2000, 280, 275, 42.0, 28000, 'Completed', '2026-06-10 07:00:00', '2026-06-10 18:00:00']);
  db.run("INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, fuel_consumed, revenue, status, dispatched_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ['TRP-003', 'Bangalore', 'Chennai', 1, 1, 750, 350, 345, 48.0, 32000, 'Completed', '2026-06-20 06:00:00', '2026-06-21 02:00:00']);
  db.run("INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, fuel_consumed, revenue, status, dispatched_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ['TRP-004', 'Delhi', 'Lucknow', 4, 2, 3500, 500, null, null, 45000, 'Dispatched', '2026-07-10 08:00:00', null]);
  db.run("INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, fuel_consumed, revenue, status, dispatched_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ['TRP-005', 'Ahmedabad', 'Surat', 7, 4, 350, 265, null, null, 18000, 'Draft', null, null]);

  // Maintenance
  db.run("INSERT INTO maintenance_logs (vehicle_id, type, description, cost, status) VALUES (?, ?, ?, ?, ?)",
    [5, 'Engine Service', 'Full engine servicing and oil change', 15000, 'Open']);
  db.run("INSERT INTO maintenance_logs (vehicle_id, type, description, cost, status) VALUES (?, ?, ?, ?, ?)",
    [1, 'Tire Replacement', 'Replaced all 4 tires', 24000, 'Closed']);
  db.run("INSERT INTO maintenance_logs (vehicle_id, type, description, cost, status) VALUES (?, ?, ?, ?, ?)",
    [3, 'Brake Repair', 'Brake pad replacement and alignment', 8500, 'Closed']);

  // Fuel logs
  db.run("INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)", [3, 1, 22.5, 2250, '2026-06-01']);
  db.run("INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)", [6, 2, 42.0, 4200, '2026-06-10']);
  db.run("INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)", [1, 3, 48.0, 4800, '2026-06-20']);
  db.run("INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)", [4, 4, 30.0, 3000, '2026-07-10']);
  db.run("INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)", [2, null, 25.0, 2500, '2026-07-05']);

  // Expenses
  db.run("INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)", [3, 1, 'Toll', 'Mumbai-Pune Expressway', 350, '2026-06-01']);
  db.run("INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)", [6, 2, 'Toll', 'NH-48 Tolls', 520, '2026-06-10']);
  db.run("INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)", [1, 3, 'Toll', 'Bangalore-Chennai NH', 680, '2026-06-20']);
  db.run("INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)", [4, 4, 'Parking', 'Overnight parking', 200, '2026-07-10']);
  db.run("INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)", [5, null, 'Maintenance', 'Engine service parts', 8000, '2026-07-08']);
}

function ensureDemoData(db) {
  ensureVehicle(db, ['TS-11-QR-4567', 'Eicher Pro 2055', 'Truck', 4200, 98400, 1950000, 'Available', 'South']);
  ensureVehicle(db, ['KL-07-ST-8899', 'Ashok Leyland Bada Dost', 'Van', 1400, 41320, 830000, 'Available', 'South']);
  ensureVehicle(db, ['HR-26-UV-7788', 'Tata Signa 1918', 'Truck', 9200, 132400, 3100000, 'On Trip', 'North']);
  ensureVehicle(db, ['TN-22-WX-3321', 'Mahindra Supro Maxitruck', 'Pickup', 950, 26540, 690000, 'In Shop', 'South']);

  ensureDriver(db, ['Lakshmi Narayanan', 'DL-2026-101001', 'C', '2026-07-20', '9000001001', 91.0, 'Available']);
  ensureDriver(db, ['Harish Menon', 'DL-2026-101002', 'CE', '2027-11-18', '9000001002', 94.5, 'Available']);
  ensureDriver(db, ['Pooja Desai', 'DL-2026-101003', 'B', '2026-07-05', '9000001003', 84.0, 'Off Duty']);
  ensureDriver(db, ['Naveen Rao', 'DL-2026-101004', 'DE', '2027-02-14', '9000001004', 72.0, 'On Trip']);

  ensureTrip(db, ['TRP-006', 'Hyderabad', 'Vijayawada', 9, 7, 1800, 275, null, null, 24000, 'Draft', null, null]);
  ensureTrip(db, ['TRP-007', 'Chennai', 'Madurai', 10, 8, 900, 460, 452, 54.5, 36000, 'Completed', '2026-07-02 05:30:00', '2026-07-02 18:10:00']);
  ensureTrip(db, ['TRP-008', 'Gurugram', 'Chandigarh', 11, 10, 4600, 290, null, null, 41000, 'Dispatched', '2026-07-11 07:20:00', null]);
  ensureTrip(db, ['TRP-009', 'Coimbatore', 'Salem', 2, 4, 600, 190, null, null, 15000, 'Cancelled', null, null]);

  ensureMaintenance(db, [10, 'Oil Change', 'Scheduled preventive maintenance before dispatch', 4200, 'Open']);
  ensureMaintenance(db, [11, 'Suspension Check', 'Alignment and suspension inspection', 6700, 'In Progress']);

  ensureFuelLog(db, [10, 7, 54.5, 5995, '2026-07-02']);
  ensureFuelLog(db, [11, 8, 35.0, 3850, '2026-07-11']);

  ensureExpense(db, [10, 7, 'Toll', 'NH44 toll corridor', 740, '2026-07-02']);
  ensureExpense(db, [11, 8, 'Fuel', 'Emergency top-up for active route', 3850, '2026-07-11']);
  ensureExpense(db, [10, null, 'Maintenance', 'Preventive service consumables', 4200, '2026-07-09']);

  ensureVehicleDocument(db, [1, 'Insurance Certificate', 'Insurance', '2026-12-31', 'https://example.com/docs/insurance-tata-ace', 'Annual insurance policy for fleet audit']);
  ensureVehicleDocument(db, [4, 'Fitness Certificate', 'Fitness', '2026-09-15', 'https://example.com/docs/fitness-eicher', 'Required before interstate dispatch']);
  ensureVehicleDocument(db, [5, 'Emission Test', 'PUC', '2026-08-01', 'https://example.com/docs/puc-force-traveller', 'Emission certificate currently under review']);

  ensureLicenseReminder(db, [5, 'license_expiry', 'safety@transitops.com', 'Urgent: Driver license expired', 'Deepak Joshi license expired on 2025-01-15. Please review compliance and suspension status.', 'Sent']);
  ensureLicenseReminder(db, [4, 'license_expiry', 'fleet@transitops.com', 'Upcoming license expiry reminder', 'Ravi Shankar license is approaching expiry. Renew before the next planning cycle.', 'Sent']);
}

function ensureVehicle(db, values) {
  const existing = queryOne(db, 'SELECT id FROM vehicles WHERE registration_number = ?', [values[0]]);
  if (!existing) {
    db.run("INSERT INTO vehicles (registration_number, name_model, type, max_load_capacity, odometer, acquisition_cost, status, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", values);
  }
}

function ensureDriver(db, values) {
  const existing = queryOne(db, 'SELECT id FROM drivers WHERE license_number = ?', [values[1]]);
  if (!existing) {
    db.run("INSERT INTO drivers (name, license_number, license_category, license_expiry, contact_number, safety_score, status) VALUES (?, ?, ?, ?, ?, ?, ?)", values);
  }
}

function ensureTrip(db, values) {
  const existing = queryOne(db, 'SELECT id FROM trips WHERE trip_number = ?', [values[0]]);
  if (!existing) {
    db.run("INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, fuel_consumed, revenue, status, dispatched_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", values);
  }
}

function ensureMaintenance(db, values) {
  const existing = queryOne(db, 'SELECT id FROM maintenance_logs WHERE vehicle_id = ? AND type = ? AND status = ?', [values[0], values[1], values[4]]);
  if (!existing) {
    db.run("INSERT INTO maintenance_logs (vehicle_id, type, description, cost, status) VALUES (?, ?, ?, ?, ?)", values);
  }
}

function ensureFuelLog(db, values) {
  const existing = queryOne(db, 'SELECT id FROM fuel_logs WHERE vehicle_id = ? AND trip_id = ? AND date = ?', [values[0], values[1], values[4]]);
  if (!existing) {
    db.run("INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)", values);
  }
}

function ensureExpense(db, values) {
  const existing = queryOne(db, 'SELECT id FROM expenses WHERE vehicle_id = ? AND type = ? AND amount = ? AND date = ?', [values[0], values[2], values[4], values[5]]);
  if (!existing) {
    db.run("INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)", values);
  }
}

function ensureVehicleDocument(db, values) {
  const existing = queryOne(db, 'SELECT id FROM vehicle_documents WHERE vehicle_id = ? AND document_name = ?', [values[0], values[1]]);
  if (!existing) {
    db.run('INSERT INTO vehicle_documents (vehicle_id, document_name, document_type, expiry_date, reference_url, notes) VALUES (?, ?, ?, ?, ?, ?)', values);
  }
}

function ensureLicenseReminder(db, values) {
  const existing = queryOne(db, 'SELECT id FROM license_reminders WHERE driver_id = ? AND subject = ?', [values[0], values[3]]);
  if (!existing) {
    db.run('INSERT INTO license_reminders (driver_id, reminder_type, recipient_email, subject, message, status) VALUES (?, ?, ?, ?, ?, ?)', values);
  }
}

function generateTripNumber(db) {
  const result = db.exec("SELECT trip_number FROM trips ORDER BY id DESC LIMIT 1");
  if (!result.length || !result[0].values.length) return 'TRP-001';
  const last = result[0].values[0][0];
  const num = parseInt(last.split('-')[1]) + 1;
  return `TRP-${String(num).padStart(3, '0')}`;
}

// Helper to convert sql.js results to array of objects
function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

function queryOne(db, sql, params = []) {
  const results = queryAll(db, sql, params);
  return results.length > 0 ? results[0] : null;
}

function runSql(db, sql, params = []) {
  db.run(sql, params);
  persistDb();
  return { changes: db.getRowsModified(), lastId: queryOne(db, 'SELECT last_insert_rowid() as id')?.id };
}

module.exports = { getDb, persistDb, generateTripNumber, queryAll, queryOne, runSql };

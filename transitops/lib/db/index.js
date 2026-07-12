const path = require('path');
const fs = require('fs');

const DB_PATH_BETTER = path.join(process.cwd(), 'database.sqlite');
const DB_PATH_SQLJS = path.join(process.cwd(), 'transitops.db');

let dbInstance = null;
let isBetterSqlite = false;
let sqlJsDB = null;

async function getDb() {
  if (dbInstance) return dbInstance;

  // 1. Try better-sqlite3 first
  try {
    const Database = require('better-sqlite3');
    const db = new Database(DB_PATH_BETTER);
    db.pragma('foreign_keys = ON');
    
    // Check if tables need setup
    initializeSchema(db, true);
    
    dbInstance = db;
    isBetterSqlite = true;
    console.log('Database initialized with better-sqlite3 at database.sqlite');
    return db;
  } catch (error) {
    console.warn('Failed to load better-sqlite3, falling back to sql.js:', error.message);
  }

  // 2. Fallback to sql.js (ASM)
  try {
    const initSqlJs = require('sql.js/dist/sql-asm.js');
    const SQL = await initSqlJs();
    let db;
    
    if (fs.existsSync(DB_PATH_SQLJS)) {
      const buffer = fs.readFileSync(DB_PATH_SQLJS);
      db = new SQL.Database(buffer);
    } else {
      db = new SQL.Database();
    }
    
    db.run('PRAGMA foreign_keys = ON');
    initializeSchema(db, false);
    saveSqlJsDb(db);
    
    dbInstance = db;
    isBetterSqlite = false;
    sqlJsDB = db;
    console.log('Database initialized with sql.js fallback at transitops.db');
    return db;
  } catch (error) {
    console.error('Critical database initialization failure:', error);
    throw error;
  }
}

function saveSqlJsDb(db) {
  if (isBetterSqlite || !db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH_SQLJS, buffer);
}

function persistDb() {
  if (!isBetterSqlite && dbInstance) {
    saveSqlJsDb(dbInstance);
  }
}

function initializeSchema(db, isBetter) {
  const runQuery = (sql) => {
    if (isBetter) db.exec(sql);
    else db.run(sql);
  };

  runQuery(`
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

  runQuery(`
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

  runQuery(`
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

  runQuery(`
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

  runQuery(`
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

  runQuery(`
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

  runQuery(`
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

  runQuery(`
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

  runQuery(`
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

  // Migrate users schema for status / updated_at
  migrateUsers(db, isBetter);

  // Auto seed if users count is zero
  const usersCount = getCount(db, isBetter, 'users');
  if (usersCount === 0) {
    seedDatabase(db, isBetter);
  }
}

function getCount(db, isBetter, table) {
  try {
    if (isBetter) {
      return db.prepare(`SELECT COUNT(*) as count FROM ${table}`).get()?.count || 0;
    } else {
      const res = db.exec(`SELECT COUNT(*) FROM ${table}`);
      return res.length > 0 ? res[0].values[0][0] : 0;
    }
  } catch {
    return 0;
  }
}

function migrateUsers(db, isBetter) {
  try {
    if (isBetter) {
      const columns = db.pragma('table_info(users)');
      const columnNames = new Set(columns.map(c => c.name));
      if (!columnNames.has('status')) {
        db.exec("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Inactive'))");
      }
      if (!columnNames.has('updated_at')) {
        db.exec('ALTER TABLE users ADD COLUMN updated_at DATETIME');
        db.exec('UPDATE users SET updated_at = created_at WHERE updated_at IS NULL');
      }
    } else {
      // sql.js helper
      const stmt = db.prepare('PRAGMA table_info(users)');
      const columnNames = new Set();
      while (stmt.step()) {
        columnNames.add(stmt.getAsObject().name);
      }
      stmt.free();
      if (!columnNames.has('status')) {
        db.run("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Inactive'))");
      }
      if (!columnNames.has('updated_at')) {
        db.run('ALTER TABLE users ADD COLUMN updated_at DATETIME');
        db.run('UPDATE users SET updated_at = created_at WHERE updated_at IS NULL');
      }
    }

    // Add triggers
    const triggerSql = `
      CREATE TRIGGER IF NOT EXISTS users_set_updated_at_on_insert
      AFTER INSERT ON users
      FOR EACH ROW
      WHEN NEW.updated_at IS NULL
      BEGIN
        UPDATE users
        SET updated_at = COALESCE(NEW.created_at, CURRENT_TIMESTAMP)
        WHERE id = NEW.id;
      END;
    `;
    if (isBetter) db.exec(triggerSql);
    else db.run(triggerSql);
  } catch (err) {
    console.error('Migration error:', err);
  }
}

function seedDatabase(db, isBetter) {
  console.log('Seeding database tables...');
  const seed = require('./seed');
  seed(db, isBetter);
  if (!isBetter) {
    saveSqlJsDb(db);
  }
}

function generateTripNumber(db) {
  let lastTripNumber = 'TRP-000';
  if (isBetterSqlite) {
    const last = db.prepare('SELECT trip_number FROM trips ORDER BY id DESC LIMIT 1').get();
    if (last) lastTripNumber = last.trip_number;
  } else {
    const res = db.exec('SELECT trip_number FROM trips ORDER BY id DESC LIMIT 1');
    if (res.length > 0 && res[0].values.length > 0) {
      lastTripNumber = res[0].values[0][0];
    }
  }
  const lastNum = parseInt(lastTripNumber.split('-')[1]) || 0;
  return `TRP-${String(lastNum + 1).padStart(3, '0')}`;
}

function queryAll(db, sql, params = []) {
  if (isBetterSqlite) {
    return db.prepare(sql).all(params);
  } else {
    const stmt = db.prepare(sql);
    if (params.length) stmt.bind(params);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  }
}

function queryOne(db, sql, params = []) {
  if (isBetterSqlite) {
    return db.prepare(sql).get(params);
  } else {
    const results = queryAll(db, sql, params);
    return results.length > 0 ? results[0] : null;
  }
}

function runSql(db, sql, params = []) {
  if (isBetterSqlite) {
    const stmt = db.prepare(sql);
    const info = stmt.run(params);
    return { changes: info.changes, lastId: info.lastInsertRowid };
  } else {
    db.run(sql, params);
    saveSqlJsDb(db);
    const lastId = queryOne(db, 'SELECT last_insert_rowid() as id')?.id;
    return { changes: db.getRowsModified(), lastId };
  }
}

module.exports = { 
  getDb, 
  persistDb, 
  generateTripNumber, 
  queryAll, 
  queryOne, 
  runSql 
};

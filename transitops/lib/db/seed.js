const bcrypt = require('bcryptjs');

module.exports = function seedDatabase(db, isBetter) {
  const salt = bcrypt.genSaltSync(10);

  const runSql = (sql, params = []) => {
    if (isBetter) {
      db.prepare(sql).run(params);
    } else {
      db.run(sql, params);
    }
  };

  // Seed Users
  const users = [
    ['Rajesh Kumar', 'admin@transitops.com', bcrypt.hashSync('admin123', salt), 'fleet_manager'],
    ['Amit Singh', 'driver@transitops.com', bcrypt.hashSync('driver123', salt), 'driver'],
    ['Priya Sharma', 'safety@transitops.com', bcrypt.hashSync('safety123', salt), 'safety_officer'],
    ['Neha Patel', 'finance@transitops.com', bcrypt.hashSync('finance123', salt), 'financial_analyst']
  ];
  users.forEach(u => {
    runSql('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', u);
  });

  // Seed Vehicles
  const vehicles = [
    ['TN-01-AB-1234', 'Tata Ace Gold', 'Truck', 1000, 45230, 850000, 'Available', 'South'],
    ['KA-05-CD-5678', 'Mahindra Bolero Pickup', 'Pickup', 1500, 32100, 950000, 'Available', 'South'],
    ['MH-12-EF-9012', 'Ashok Leyland Dost', 'Van', 1250, 67500, 720000, 'Available', 'West'],
    ['DL-08-GH-3456', 'Eicher Pro 2049', 'Truck', 5000, 120300, 1800000, 'On Trip', 'North'],
    ['GJ-06-IJ-7890', 'Force Traveller', 'Bus', 3000, 89200, 1500000, 'In Shop', 'West'],
    ['RJ-14-KL-2345', 'Tata 407', 'Truck', 3500, 54600, 1100000, 'Available', 'North'],
    ['AP-09-MN-6789', 'Maruti Suzuki Eeco', 'Van', 500, 28700, 450000, 'Available', 'South'],
    ['UP-32-OP-0123', 'BharatBenz 1015R', 'Truck', 8000, 156800, 2500000, 'Retired', 'North']
  ];
  vehicles.forEach(v => {
    runSql('INSERT INTO vehicles (registration_number, name_model, type, max_load_capacity, odometer, acquisition_cost, status, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', v);
  });

  // Seed Drivers
  const drivers = [
    ['Suresh Reddy', 'DL-2024-001234', 'CE', '2027-06-15', '9876543210', 92.5, 'Available'],
    ['Mohammed Iqbal', 'DL-2023-005678', 'C', '2026-12-30', '9876543211', 88.0, 'On Trip'],
    ['Vikram Yadav', 'DL-2024-009012', 'DE', '2027-03-20', '9876543212', 95.0, 'Available'],
    ['Ravi Shankar', 'DL-2022-003456', 'C', '2026-08-10', '9876543213', 78.5, 'Available'],
    ['Deepak Joshi', 'DL-2024-007890', 'B', '2025-01-15', '9876543214', 65.0, 'Suspended'],
    ['Arjun Nair', 'DL-2024-002345', 'CE', '2027-09-25', '9876543215', 97.5, 'Off Duty']
  ];
  drivers.forEach(d => {
    runSql('INSERT INTO drivers (name, license_number, license_category, license_expiry, contact_number, safety_score, status) VALUES (?, ?, ?, ?, ?, ?, ?)', d);
  });

  // Seed Trips
  const trips = [
    ['TRP-001', 'Mumbai', 'Pune', 3, 1, 800, 150, 148, 22.5, 15000, 'Completed', '2026-06-01 08:00:00', '2026-06-01 16:00:00'],
    ['TRP-002', 'Delhi', 'Jaipur', 6, 3, 2000, 280, 275, 42.0, 28000, 'Completed', '2026-06-10 07:00:00', '2026-06-10 18:00:00'],
    ['TRP-003', 'Bangalore', 'Chennai', 1, 1, 750, 350, 345, 48.0, 32000, 'Completed', '2026-06-20 06:00:00', '2026-06-21 02:00:00'],
    ['TRP-004', 'Delhi', 'Lucknow', 4, 2, 3500, 500, null, null, 45000, 'Dispatched', '2026-07-10 08:00:00', null],
    ['TRP-005', 'Ahmedabad', 'Surat', 7, 4, 350, 265, null, null, 18000, 'Draft', null, null]
  ];
  trips.forEach(t => {
    runSql('INSERT INTO trips (trip_number, source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, actual_distance, fuel_consumed, revenue, status, dispatched_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', t);
  });

  // Seed Maintenance Logs
  const maintenance = [
    [5, 'Engine Service', 'Full engine servicing and oil change', 15000, 'Open'],
    [1, 'Tire Replacement', 'Replaced all 4 tires', 24000, 'Closed'],
    [3, 'Brake Repair', 'Brake pad replacement and alignment', 8500, 'Closed']
  ];
  maintenance.forEach(m => {
    runSql('INSERT INTO maintenance_logs (vehicle_id, type, description, cost, status) VALUES (?, ?, ?, ?, ?)', m);
  });

  // Seed Fuel Logs
  const fuel = [
    [3, 1, 22.5, 2250, '2026-06-01'],
    [6, 2, 42.0, 4200, '2026-06-10'],
    [1, 3, 48.0, 4800, '2026-06-20'],
    [4, 4, 30.0, 3000, '2026-07-10'],
    [2, null, 25.0, 2500, '2026-07-05']
  ];
  fuel.forEach(f => {
    runSql('INSERT INTO fuel_logs (vehicle_id, trip_id, liters, cost, date) VALUES (?, ?, ?, ?, ?)', f);
  });

  // Seed Expenses
  const expenses = [
    [3, 1, 'Toll', 'Mumbai-Pune Expressway', 350, '2026-06-01'],
    [6, 2, 'Toll', 'NH-48 Tolls', 520, '2026-06-10'],
    [1, 3, 'Toll', 'Bangalore-Chennai NH', 680, '2026-06-20'],
    [4, 4, 'Parking', 'Overnight parking', 200, '2026-07-10'],
    [5, null, 'Maintenance', 'Engine service parts', 8000, '2026-07-08']
  ];
  expenses.forEach(e => {
    runSql('INSERT INTO expenses (vehicle_id, trip_id, type, description, amount, date) VALUES (?, ?, ?, ?, ?, ?)', e);
  });

  console.log('Seeding completed successfully!');
};

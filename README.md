# TransitOps

Smart Transport Operations Platform built for a hackathon using Next.js 14 and SQLite.

TransitOps helps logistics and fleet teams manage vehicles, drivers, trips, maintenance, fuel, expenses, compliance, and operational analytics from one dashboard.

## Overview

Many transport teams still manage operations with spreadsheets and manual logs. TransitOps turns that workflow into a centralized web platform with:

- secure login with role-based access control
- vehicle and driver lifecycle management
- trip dispatch with business-rule validation
- automatic status transitions
- maintenance workflow and shop blocking
- fuel and expense logging
- dashboard KPIs, alerts, and analytics
- document expiry tracking and notifications

## Tech Stack

- `Next.js 14`
- `React 18`
- `better-sqlite3`
- `sql.js` fallback
- `Chart.js`
- `jsPDF`
- `lucide-react`

## Features

### Core Modules

- `Dashboard`
  - active fleet KPIs
  - dispatch readiness score
  - fleet health score
  - action-required alerts
  - compliance center
  - service calendar
  - trip profitability and regional insights

- `Authentication + RBAC`
  - email/password login
  - role-specific access
  - protected application routes

- `Vehicle Registry`
  - add, edit, delete vehicles
  - unique registration number validation
  - status tracking: `Available`, `On Trip`, `In Shop`, `Retired`
  - vehicle document tracking

- `Driver Management`
  - add, edit, delete drivers
  - license expiry visibility
  - safety score tracking
  - reminder logs for expiring licenses

- `Trip Management`
  - create draft trips
  - dispatch, complete, and cancel trips
  - vehicle capacity validation
  - driver availability and license validation
  - automatic vehicle/driver status changes

- `Maintenance Workflow`
  - create maintenance logs
  - automatically move vehicles to `In Shop`
  - close maintenance and restore vehicle availability

- `Fuel & Expense Management`
  - fuel logs
  - maintenance/toll/other expense logs
  - operational cost summary per vehicle

- `Reports & Analytics`
  - fleet utilization
  - fuel efficiency
  - operational cost breakdown
  - vehicle ROI
  - trip profitability
  - regional analytics
  - CSV export

### Bonus Features

- dark mode and light mode
- notification bell with live operational alerts
- global search in header
- vehicle document expiry tracker
- reminder scheduler view
- dashboard audit/timeline feed

## Business Rules Implemented

- vehicle registration number must be unique
- retired or in-shop vehicles cannot be dispatched
- suspended drivers or drivers with expired licenses cannot be assigned
- a vehicle already on trip cannot be assigned again
- a driver already on trip cannot be assigned again
- cargo weight cannot exceed vehicle max load capacity
- dispatching a trip sets vehicle and driver to `On Trip`
- completing a trip restores vehicle and driver to `Available`
- cancelling a dispatched trip restores vehicle and driver to `Available`
- creating active maintenance puts the vehicle into `In Shop`
- closing maintenance restores the vehicle unless retired

## Demo Roles

The app seeds demo users automatically on first run.

| Role | Email | Password |
|---|---|---|
| Fleet Manager | `admin@transitops.com` | `admin123` |
| Driver Operations | `driver@transitops.com` | `driver123` |
| Safety Officer | `safety@transitops.com` | `safety123` |
| Financial Analyst | `finance@transitops.com` | `finance123` |

## Project Structure

```text
transitops/
├─ app/                # Next.js App Router entry routes
├─ frontend/           # UI pages and shared frontend components
├─ backend/            # Route handlers and backend services
├─ lib/
│  ├─ db/              # database init, schema, seeding
│  └─ auth.js          # auth helpers
└─ package.json
```

## Getting Started

### Prerequisites

- `Node.js 20.x LTS` recommended
- `npm` installed and available in terminal

Node 24 may work in some setups, but `Node 20 LTS` is the safer version for this repo, especially because of native SQLite dependencies.

### Installation

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### Production Build

```bash
npm run build
npm start
```

## Database

This project uses SQLite locally.

- primary runtime: `better-sqlite3`
- fallback runtime: `sql.js`

Database files used by the app:

- `database.sqlite`
- `transitops.db` fallback

On first run, the app:

- initializes schema
- creates tables
- seeds demo users and sample transport data

## Main API Areas

- `/api/auth/login`
- `/api/auth/me`
- `/api/dashboard`
- `/api/vehicles`
- `/api/drivers`
- `/api/trips`
- `/api/maintenance`
- `/api/fuel-logs`
- `/api/expenses`
- `/api/reports`
- `/api/notifications`
- `/api/license-reminders`
- `/api/search`

## Hackathon Deliverables Covered

- responsive web interface
- authentication with RBAC
- CRUD for vehicles and drivers
- trip management with validations
- automatic status transitions
- maintenance workflow
- fuel and expense tracking
- dashboard with KPIs

## Notes

- This project is designed for local demo and hackathon presentation use.
- Email reminders are represented as reminder records/logs in the application workflow.
- Vehicle document management currently stores metadata and reference links rather than uploaded files.

## Screens / Flow

Suggested demo order:

1. Login as Fleet Manager
2. Open Dashboard and show KPIs, alerts, and notifications
3. Add or edit a vehicle
4. Add or edit a driver
5. Create and dispatch a trip
6. Complete the trip and show automatic status reset
7. Create a maintenance log and show vehicle exclusion from dispatch
8. Open Fuel & Expenses and Reports for analytics

## Repository Setup Tip

Do not commit `node_modules/` or large local build artifacts.

Recommended `.gitignore` entries:

```gitignore
node_modules
.next
database.sqlite
transitops.db
```

## Author

Built as a hackathon transport operations dashboard project using Next.js.

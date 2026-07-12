# TransitOps Architecture Split

`TransitOps` stays as one Next.js project, but it is now organized as two clear layers:

- Frontend: UI, page composition, filters, charts, forms, auth state
- Backend: API routes, business rules, data aggregation, persistence

## Dashboard Split

### Frontend

- [app/dashboard/page.js](/D:/Odoo/transitops/app/dashboard/page.js)
  Entry page that composes the dashboard experience
- [app/dashboard/useDashboardData.js](/D:/Odoo/transitops/app/dashboard/useDashboardData.js)
  Frontend data hook for loading and filtering dashboard state
- [app/dashboard/components/DashboardFilters.js](/D:/Odoo/transitops/app/dashboard/components/DashboardFilters.js)
  Filter controls for vehicle type, vehicle status, and region
- [app/dashboard/components/KPIGrid.js](/D:/Odoo/transitops/app/dashboard/components/KPIGrid.js)
  KPI card rendering
- [app/dashboard/components/DashboardCharts.js](/D:/Odoo/transitops/app/dashboard/components/DashboardCharts.js)
  Chart rendering
- [app/dashboard/components/RecentTripsTable.js](/D:/Odoo/transitops/app/dashboard/components/RecentTripsTable.js)
  Recent activity table

Frontend responsibilities:

- Fetch dashboard data from `/api/dashboard`
- Maintain selected filters
- Render KPI cards, charts, and recent trips
- Stay presentation-focused with no business rule ownership

### Backend

- [app/api/dashboard/route.js](/D:/Odoo/transitops/app/api/dashboard/route.js)
  Authenticated HTTP endpoint
- [lib/services/dashboard.js](/D:/Odoo/transitops/lib/services/dashboard.js)
  Dashboard aggregation and filter parsing

Backend responsibilities:

- Read and validate dashboard filters
- Aggregate KPI counts and chart datasets
- Return filter options
- Keep dashboard business logic out of the page component

## Whole Project Split

### Frontend Layer

- `app/**/page.js`
- `app/components/*`
- `app/contexts/*`
- `app/dashboard/components/*`
- `app/dashboard/useDashboardData.js`

Modules owned by frontend:

- Login
- Dashboard
- Vehicles
- Drivers
- Trips
- Maintenance
- Fuel & Expenses
- Reports

Frontend owns:

- Forms and validation feedback
- Page state
- Role-aware navigation
- Tables, charts, and modals
- Calling backend APIs

### Backend Layer

- `app/api/**/route.js`
- `lib/auth.js`
- `lib/db/index.js`
- `lib/services/*`

Modules owned by backend:

- Authentication
- RBAC
- Vehicle rules
- Driver rules
- Trip lifecycle
- Maintenance transitions
- Expense and fuel recording
- Reporting formulas
- Dashboard aggregation

Backend owns:

- Database access
- Data integrity
- Status transitions
- Hard business-rule enforcement
- Aggregated analytics

## API Contract Shape

### Dashboard

`GET /api/dashboard`

Supported query params:

- `vehicleType`
- `vehicleStatus`
- `region`

Response includes:

- KPI totals
- `tripStatusDistribution`
- `vehicleTypeDistribution`
- `recentTrips`
- `filters`
- `filterOptions`

## Team Split Recommendation

### Frontend teammate

- Build pages and reusable UI components
- Connect filters and forms to APIs
- Handle loading, error, and empty states

### Backend teammate

- Maintain API routes and services
- Enforce transport business rules
- Keep database schema and seed data stable
- Produce dashboard/report aggregates

## Rule of Thumb

- If it changes how something looks or interacts, it belongs to the frontend.
- If it decides whether something is allowed or computes business data, it belongs to the backend.

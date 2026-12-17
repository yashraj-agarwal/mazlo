# Rental OS

Rental OS manages individually tracked equipment and vehicles, customer reservations, service downtime, rental contracts, receipts, and return inspections. It runs as the `rental-os` product module in the Veyraform workspace.

## Local setup

From the workspace root, copy `.env.example` to `.env`, set `APP_PRODUCT=rental-os`, and run:

```powershell
npm install
npm run dev
```

The default development database is persistent embedded PGlite. Set `DATABASE_URL` to use PostgreSQL instead. Apply the shared and Rental OS migrations with the workspace migration command, then seed the demo tenant with `npm run db:seed`.

## Rental behavior

- Booking and maintenance time ranges reserve an asset in PostgreSQL. Ranges are half-open (`[start, end)`), so one reservation may begin exactly when another ends.
- Enquiries do not reserve availability; confirmed and dispatched bookings do. Scheduled and in-progress maintenance reserve availability.
- Rental rates and terms are captured when a booking is created. Dispatch is permitted only during the scheduled period. A return inspection is required before closing a dispatched booking.
- Money values are integer minor currency units. Set the applicable tax basis points on each booking; the app does not infer local tax rules.
- Payment, inspection, contract, and status changes are audited by the shared server layer.

## Verification

Run the integration test from the workspace root:

```powershell
npx tsx --test apps/rental-os/rental.test.ts
```

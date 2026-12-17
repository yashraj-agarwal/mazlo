# Veyraform Projects

Projects provides delivery planning, a persisted task board, milestones, time capture, lightweight project billing and a client progress portal. Its records are stored in the shared tenant-scoped records table and pass resource schema/hooks for API edits and imports.

## Delivery and time

Projects own the client, schedule, budget, billing and cost rates, assigned team accounts, and portal switch. The overview includes a five-column task board. Members can move cards by dragging or use the keyboard-accessible status selector; movement persists through a version-checked action and still enforces dependencies. Tasks support priority, due dates, dependencies, assignment, recurring follow-up and blocked status. Dependencies are checked for project ownership, self-reference and cycles; tasks cannot complete until prerequisites are done. Completing a recurring task creates its next dated copy. The workspace computes project completion from done tasks. Timers create a time entry when stopped; entries capture rates and calculate billable and internal values in integer minor units.

## Milestones, billing and portal

Milestones can be published individually. Approved documents can share their summaries in the portal. Invoices track line items, tax, discount, paid and outstanding amounts. Payments update the invoice balance transactionally. Invoice-from-time locks currently unbilled billable entries in the same transaction that creates a draft invoice, so those entries cannot be claimed again or edited afterward. This is operational project billing; it does not issue tax-compliant invoices or replace accounting software.

The portal returns only projects linked to the authenticated client with portal sharing enabled, and projects, milestone summaries, approved deliverables, requests and discussion are selected into a safe projection. Client requests and comments have working forms and are create-only; project ID ownership and portal state are validated against tenant-scoped SQL, and generic client updates remain denied. Internal project notes, costs, task details, and unpublished document content are not part of the portal projection.

## Not implemented

The interface includes project overview, drag-and-drop and keyboard task status movement, next tasks, milestones, timers and resource shortcuts. There is no user directory picker, template-apply workflow, legal invoice generation, email notifications, file attachments specific to the portal, or client task editing. Team assignment accepts account UUIDs from organization settings. Run the portfolio migrations to install the one-active-timer constraint.

Copy [`.env.example`](.env.example) values into the monorepo root `.env` for local configuration, setting `APP_PRODUCT=projects` when running this app. Run domain and PGlite API checks with `npx tsx --test apps/projects/domain.test.ts apps/projects/server.test.ts`. The API check creates a seeded tenant, verifies dashboard and portal projections, creates client requests/comments through scoped actions, confirms client updates are denied, persists task movement and verifies invoiced time cannot be billed twice. `npm run check` type-checks the monorepo.

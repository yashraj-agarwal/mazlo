# Veyraform Business OS

Inventory, purchasing, sales, invoice balances and operating expenses for a small business. This product is a management operations system, not statutory accounting software.

## Implemented

- Shared authenticated organisation workspace and server-enforced roles. Viewers can inspect the live operational overview; members can create commercial records and normal stock movements; managers/admins additionally post adjustments and returns.
- Product catalogue with SKU uniqueness, category, variant label, barcode, unit, cost, selling price, tax, reorder point and archival. Supplier/customer profiles and multiple warehouses.
- Persistent stock receipt, issue, adjustment and transfer ledger. Posted movements and payments are immutable. Product locks, guarded quantity updates, transactions, RLS and composite tenant foreign keys prevent cross-tenant or negative balances.
- Draft → confirmed → received purchase orders and draft → confirmed → dispatched sales orders. Confirmation freezes party, warehouse and line items. Posting updates inventory in the same transaction. Duplicate posting cannot add or subtract stock twice.
- Quantity-limited purchase/sales returns with a manager-only workflow and retained movement history. A return cannot exceed the original order quantity, including earlier returns.
- Sales and purchase invoices with exact integer monetary arithmetic, per-line tax/discount rounding, payment tracking and overpayment protection. Issued invoices are locked; paid invoices cannot be voided.
- Operational home with real stock, warehouse filtering, SKU/name/category search, low-stock alerts, confirm/receive/dispatch actions, return dialog, receivables, payables, operating expenses and movement history.
- Management valuation at current catalogue cost and a dispatch-time gross-margin estimate. All metrics derive from stored records. The seed organisation is explicitly a demonstration.
- Shared table CRUD/search/filter/paging, import/export, attachments, PDF and organisation settings are supplied by the application platform; see its documentation for availability and limits.

## Stack and installation

React / TypeScript / Vite, shared Express API with Passport authentication, Zod validation and PostgreSQL. Local development uses PGlite; production uses PostgreSQL. Install from `veyraform-products/`:

```sh
npm ci
# Copy .env.example to .env and set APP_PRODUCT=business-os.
npm run db:migrate
npm run db:seed
npm run dev
# In another terminal, with VITE_PRODUCT=business-os:
npm run dev:web
```

The parent README is authoritative for common environment variables, demo login, frontend/API ports, object storage and provisioning. No external integration credentials are required by Business OS itself. Do not seed a live customer organisation with demonstration data.

## Database schema and migration

Business records live in the shared `records` table, namespaced by product, tenant and resource. Zod schemas in `server.ts` define each JSON document and its links. Shared database migration tooling loads `migrations/001_inventory.sql` after creating the core tables and `veyraform_tenant` role.

`business_stock_balances` holds a nonnegative integer quantity for each `(tenant_id, product_id, warehouse_id)`. It has composite foreign keys to the tenant's product and warehouse records. `business_order_returns` links each return to an order, product and immutable movement; its quantities support cumulative return limits. Both use forced row-level security. Partial unique database indexes protect SKU, warehouse code, document number and payment reference under concurrent requests.

All stock posting locks product records in stable UUID order. Order/return/payment operations lock the relevant parent document, and execute inside the shared request transaction. Server write hooks also run on imports, so import cannot bypass financial or inventory rules. Corrections should be appended; direct database edits invalidate the ledger's guarantees.

## API

All endpoints use the authenticated same-origin session and shared CSRF controls. Product prefix: `/api/business-os`.

| Endpoint | Behavior |
|---|---|
| `GET /dashboard` | Stored-data management metrics, monthly invoice series, recent movement records |
| `GET /:resource` | Search/filter/paginate records |
| `POST /:resource` | Validate and create `{data}` |
| `PATCH /:resource/:id` | Update `{data,version}` with optimistic concurrency |
| `DELETE /:resource/:id?version=n` | Delete only where the resource's business rules permit |
| `POST /actions/operations-state` | Read stock, orders, outstanding invoices and financial summary; viewers allowed |
| `POST /actions/advance-order` | `{id,kind:"purchase"|"sales",version}`; confirm or post the next state |
| `POST /actions/inventory-return` | `{orderId,kind,productId,quantity,reason}`; managers/admins only |

Resources: `products`, `warehouses`, `stock-movements`, `suppliers`, `customers`, `purchase-orders`, `sales-orders`, `invoices`, `payments`, `expenses`.

All money is stored in integer **minor currency units**. For example, INR 125.50 is `12550`. A rate of `1800` basis points is 18%. Line items are arrays such as:

```json
[{"productId":"b0000000-0000-4000-8000-000000000031","quantity":4,"unitPrice":225000,"taxBps":1800,"discountBps":500}]
```

Totals are calculated server-side. Do not send editable computed totals. Financial records use the organisation's single configured currency; multi-currency conversion is unavailable.

## Test and build

```sh
npx tsx --test apps/business-os/domain.test.ts apps/business-os/inventory.test.ts
npm run check
npm run build
```

Unit tests cover exact monetary calculations, rounding, order transitions and stock movement validation. The integration test exercises real PostgreSQL via PGlite, RLS, transaction rollback, insufficient stock, transfer conservation, duplicate postings and invoice payment rules. See the parent validation report for which commands were actually executed.

Deploy the shared API with `APP_PRODUCT=business-os`, the corresponding built frontend and your own PostgreSQL database, session secret, organisation data and production storage settings. Serve through HTTPS. Migrations require an owner connection; request transactions use the restricted tenant role. Refer to the parent deployment documentation for the supported build output and start command.

## Deliberate limitations

- No general ledger, statutory tax filing, fiscal numbering rules, bank reconciliation, payroll or legal accounting compliance claim.
- Invoices and orders are separate documents; order posting does not auto-create an invoice. Returns affect stock, but do not create credit notes or refunds. Handle credit notes/refunds in an accounting system.
- Inventory uses whole units. Unit conversion, fractional stock, serialized inventory, reservation/available-to-promise and weighted-average/FIFO costing are not implemented.
- Batch text is traceability metadata only; availability is tracked at SKU/warehouse level, not batch-expiry level. Variants are separate SKUs with a variant label, not a configurable variant matrix.
- Valuation is quantity × current catalogue cost. Dispatch margin snapshots catalogue cost and excludes operating expenses and returns; it is an estimate, not an accounting profit statement.
- Line-item editing uses product, quantity, unit price, tax and discount fields. Supplier portals, automated replenishment, barcode scanning, custom report builders, quotations and external accounting integrations are unavailable.
- Aggregated operations overview currently loads each resource set in memory; the shared pagination limits and practical dataset limits are described in the parent documentation. High-volume reporting should use dedicated SQL aggregates/read models.

## Integration references

Shared PostgreSQL tenant isolation and authentication follow the parent architecture. No unofficial communication APIs or fabricated integrations are used here.

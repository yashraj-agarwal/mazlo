# Veyraform products

Five applications share a React interface, an Express API, Passport sessions, and PostgreSQL storage. Each runs as its own service using `APP_PRODUCT`.

| Application | Start with |
| --- | --- |
| [CRM](apps/crm/README.md) | Lead conversion, pipeline board, follow-ups and quotations |
| [Connect](apps/connect/README.md) | WhatsApp inbox, routing rules and message history |
| [Business OS](apps/business-os/README.md) | Stock, warehouses, purchasing, sales and payments |
| [Projects](apps/projects/README.md) | Client work, tasks, time, invoices and portal |
| [Rental OS](apps/rental-os/README.md) | Availability, bookings, dispatch, returns and maintenance |

## Run the local demo

From this directory with Node 24, run the following in PowerShell.

```powershell
npm ci
Copy-Item .env.example .env
npm run db:seed
npm run build
npm start
```

Open [http://127.0.0.1:4100](http://127.0.0.1:4100) and sign in as `admin@veyraform.demo` with the `DEMO_PASSWORD` in your local `.env`. The example uses a published demo-only password. Stop the server and change `APP_PRODUCT` to `crm`, `connect`, `business-os`, `projects` or `rental-os` to switch products. Each app uses the seeded demonstration organization and its own records. The sample data persists in `.data/postgres`; run one Node process per embedded database directory.

For hot reload, run `npm run dev` and `npm run dev:web` in separate terminals, then open the Vite URL. The development API logs its address. `npm run db:migrate` applies all pending SQL migrations. `npm run db:provision` creates a new organization and administrator using `OWNER_EMAIL`, `OWNER_PASSWORD`, `OWNER_NAME` and `OWNER_ORGANIZATION` from the environment. Remove those provisioning secrets from the environment when done.

## Deploy one product

1. Create a dedicated PostgreSQL database and private file storage for the deployment. The optional [Compose configuration](compose.yaml) starts PostgreSQL locally. The app accepts a supported PostgreSQL connection string in `DATABASE_URL`.
2. Run `npm ci`, `npm run check` and `npm run build`. The build outputs one client per product under `dist/apps/` and a common server entry point under `dist/server/`.
3. Run `npm run db:migrate` with the database owner connection. The migration connection needs permission to install `btree_gist` and create the `veyraform_tenant` role. If the runtime role differs from the migration role, follow the [database access instructions](documentation/ARCHITECTURE.md#database-access).
4. Set `NODE_ENV=production`, `APP_PRODUCT`, `DATABASE_URL`, a random `SESSION_SECRET` of at least 32 characters, `APP_ORIGIN` to the canonical HTTPS origin, and `HOST=0.0.0.0` where required. Leave public signup and demo mode off unless intentionally enabled. Run the provisioning command once to create a tenant and administrator.
5. Start with `npm start`, or use the [Dockerfile](Dockerfile) with the same environment. Use a TLS reverse proxy and persist uploaded files via S3 configuration or a mounted `UPLOAD_PATH`. Enable `TRUST_PROXY=1` only behind a proxy that overwrites client forwarding headers. `GET /api/health` checks the database connection.

Configure and verify integrations using each product's README. Back up PostgreSQL and object storage together, and test a restore before onboarding users.

## Verification

```powershell
npm run check
npm test
npm run build
npm audit --omit=dev
```

The HTTP and business logic tests use embedded PostgreSQL with real migrations and constraints. The browser check uses installed Chromium or Chrome. Build and seed first, stop any server using the embedded database, set `CHROMIUM_EXECUTABLE` and `DEMO_PASSWORD`, then run `npx tsx infrastructure/scripts/browser-check.ts`. It checks each built application at desktop and mobile widths and saves screenshots under `test-results/`.

See [architecture and API](documentation/ARCHITECTURE.md), [implementation contracts](documentation/CONTRACTS.md), and the product READMEs for current coverage and limits.

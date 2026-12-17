# Veyraform architecture

The product repository lives beside the Astro site. Product routes and runtime dependencies are confined to the product monorepo. A selected product mounts its own navigation, workflows, and dashboard on the shared shell. Products share code, and can run with separate PostgreSQL databases, object stores, hostnames and secrets.

## Request and data model

1. Express serves the selected product's assets and same-origin API.
2. Passport authenticates Argon2id passwords. The browser stores a signed, HTTP-only session cookie. Sessions live in PostgreSQL and memberships are reloaded on every request.
3. Mutations verify a session CSRF token and the browser origin. Product APIs check the role and, for Projects client accounts, the associated client record.
4. Each product transaction switches to the restricted database role and sets the tenant ID locally. Row-level security enforces the tenant even if product SQL drops a predicate. Validation, link checks, record version checks, hooks and audit logging run in the same transaction.
5. Product records have a version, tenant, resource type and validated JSON data. Normalized auxiliary tables enforce stock and reservation rules that require relational constraints. Product hooks maintain calculated values. Currency values are integer minor units. A workspace uses one currency and assumes two fractional digits.

## Database access

The migration connection is separate from the runtime connection when `MIGRATION_DATABASE_URL` is supplied. The runtime login should have `NOSUPERUSER NOBYPASSRLS`, no database ownership, and permission to `SET ROLE veyraform_tenant`. For a separately created runtime login, grant it the restricted role plus the following narrow identity grants as a migration administrator. Substitute the actual runtime role name.

```sql
GRANT USAGE ON SCHEMA public TO veyraform_runtime;
GRANT veyraform_tenant TO veyraform_runtime;
GRANT SELECT, INSERT, UPDATE ON organizations, users, memberships TO veyraform_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON sessions TO veyraform_runtime;
```

For Connect webhook routing, grant the runtime login access to the two narrow lookup functions. The runtime does not need unrestricted reads of the channel table.

```sql
GRANT EXECUTE ON FUNCTION public.connect_channel_tenant_for_phone(text) TO veyraform_runtime;
GRANT EXECUTE ON FUNCTION public.connect_verify_token_valid(text) TO veyraform_runtime;
```

The identity and session tables are queried before the tenant role switch. Their SQL is scoped by authenticated user and membership. Product tables are accessed under row-level security. Apply SQL migrations before starting a production build. Run migrations once per deployment. PostgreSQL backups must include the database and any private object storage attached to it. Expired sessions can be purged periodically with `DELETE FROM sessions WHERE expires_at < now()`.

## API

Request JSON from the same origin. Start with `GET /api/session` to obtain a CSRF token, then send `X-CSRF-Token` with mutations. Sign-in rotates the session. JSON errors use `{error:{message,code,fields?}}`.

| Method and path | Purpose |
| --- | --- |
| `GET /api/health` | Database readiness and enabled product |
| `POST /api/auth/login` | Email and password sign-in |
| `POST /api/auth/register` | Organization signup when enabled |
| `POST /api/auth/logout` | Destroy the session |
| `GET/PATCH /api/settings` | Workspace profile. Changes require administrator access |
| `GET/POST /api/team` | List and create organization accounts as an administrator |
| `PATCH /api/team/:id` | Change another account's role |
| `GET /api/notifications` and `POST /api/notifications/read` | Personal notifications and read status |
| `GET /api/:product/dashboard` | Metrics derived from stored records |
| `GET /api/:product/:resource` | Search, status filter, sort and page through records |
| `POST /api/:product/:resource` | Create from `{data}` |
| `GET/PATCH/DELETE /api/:product/:resource/:id` | Read, change or delete. Changes require the latest version |
| `POST /api/:product/:resource/bulk` | Atomic version-checked updates or deletes |
| `GET /api/:product/:resource/export?format=csv|xlsx` | Download current resource data |
| `POST /api/:product/:resource/import?commit=true` | Upload a CSV/XLSX file. Omit commit for field preview |
| `GET /api/:product/:resource/:id/pdf` | Record PDF |
| `GET/POST /api/:product/:resource/:id/attachments` | Find or add private files |
| `GET /api/:product/:resource/:id/attachments/:fileId` | Download an authorized attachment |
| `POST /api/:product/actions/:action` | Product-specific workflows |
| `GET /api/:product/audit` | Manager and administrator change history |

Pagination takes `q`, `status`, `sort`, `direction`, `page` and `limit`. Imports use defined field keys as column names, linked record IDs for references, and integer minor units for monetary columns. A preview validates field structure. Commit checks business rules and relationships. Update payloads include `version`, and DELETE uses `?version=`.

## Current boundaries

- This release has role patterns and resource-specific rules. Custom permission matrices, identity federation, MFA, password recovery, and email invitations are outside the current implementation.
- Request limits are per process. A multi-replica deployment needs shared edge rate limiting and shared storage. The JSON record store supports server pagination. Exports and some aggregate reports still load all matching rows, so benchmark them against expected volumes.
- The PDF route generates a generic record document. Customer-facing quotation, invoice and contract templates, signature services and statutory accounting need separate implementation or validation.
- XLSX imports support a single worksheet and bounded file sizes. A mapping UI and preview of all business-rule failures are unavailable.
- Uploads accept PDF, JPEG, PNG and plain text and are downloaded as attachments. Deployment operators should apply their storage retention and scanning policies. Removing a record removes its file metadata, and orphaned object cleanup is an operational task.
- Live vendor connections and cloud deployments require working credentials and an environment-specific acceptance test. Each product README describes its current integration coverage.

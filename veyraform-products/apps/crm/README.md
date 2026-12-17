# Veyraform CRM

A tenant-isolated sales application built on the shared React, Express, Passport and PostgreSQL foundation. The custom workspace presents an editable pipeline, follow-up agenda, qualified-lead conversion and stored-data performance reporting.

## Working capabilities

- Leads, contacts, companies, opportunities, activities, quotations, salespeople and configurable stages persist to PostgreSQL. Shared table screens provide create/edit/delete, filtering, search, sorting, import/export and record details.
- Lead scoring, duplicate-email protection, tags, flat custom fields and customer conversion. Conversion is transactional, links an existing contact by email and creates a connected opportunity.
- Pipeline drag-and-drop and keyboard-accessible stage selectors. Sales representatives progress one stage at a time; managers may correct/reopen deals. Lost deals require a reason. Stage history is immutable through the public API.
- Connected contact/company/deal/activity/quotation references. `contact-context` returns the related customer view. Dependencies prevent deleting referenced customers or companies.
- Activities support calls, meetings, externally sent email logs, tasks and follow-ups. Completing an activity records a timestamp. The agenda includes overdue work.
- Itemised quotations calculate monetary amounts in integer minor units, allocate discounts exactly and round tax per line. Status transitions are controlled; sent commercial terms must return to draft before editing, and approved offers are locked. Approval is a staff-recorded event, not a customer electronic signature.
- The dashboard calculates open/weighted pipeline, won value, win rate, qualified leads and upcoming activities from stored records. Reports show lead sources, all-time conversion and salesperson outcomes.
- Configuration mutations require manager/admin permissions server-side. Organisation membership and login roles are managed by the shared settings system; the sales directory is not an authentication role editor.

## Setup and deployment

From `veyraform-products`, run `npm ci`, copy the root `.env.example` to `.env`, select `APP_PRODUCT=crm`, then follow the root README for migrations, initial account and demo seeding. `npm run dev` serves the API and `npm run dev:web` serves the Vite client. The shared build produces `dist/apps/crm` and `dist/server/index.js`. In production, set `APP_PRODUCT=crm`, the PostgreSQL URL, session secret and canonical origin, then run the documented container or `npm start`.

The exact environment variables, Node version, backup procedure, file-storage configuration and reverse-proxy requirements are documented in the root README and `.env.example`. CRM has no additional integration secrets. Explicit demo seeds use `.example` and `example.com` identities; all sample records are labelled by the demo organisation.

## Database and API

Business records live in the shared `records` table under `product='crm'`, protected by tenant RLS and the shared authorisation layer. `migrations/001_crm_constraints.sql` adds tenant-scoped unique email, unique stage name/order and activity/stage lookup indexes. Seed order is stages → salespeople → companies → contacts → leads → opportunities → activities → quotations. Running seeds must not overwrite real customer records.

CRUD: `/api/crm/{resource}` and `/api/crm/{resource}/{id}` use the shared API contract. Updates carry the latest record version. Resource names are `leads`, `contacts`, `companies`, `deals`, `activities`, `quotations`, `team`, `stages`, `stage-history`. Stage history is read-only externally.

Actions (`POST /api/crm/actions/{action}`):

| Action | JSON input | Result |
| --- | --- | --- |
| `move-deal` | `{id, stageId, version, lostReason?}` | Updated opportunity and recorded stage history |
| `complete-activity` | `{id, version, notes?}` | Completed activity |
| `convert-lead` | `{id, version, dealName, closeDate}` | `{contact, deal}`; only qualified leads |
| `contact-context` | `{id}` | Contact, company, deals, activities and quotations |

`GET /api/crm/dashboard` returns derived metrics, stage values and upcoming activities. Monetary values in the API and quotation line JSON are integer minor units. `taxBps=1800` means 18%; form money fields display major currency units. No tax-compliance claim is made.

## Testing

`npx tsx --test apps/crm/domain.test.ts` checks exact discount/tax calculations, overflow rejection, stage transitions, reopening permissions, quote transitions, scoring and validation. Run the root integration suite for authentication, RLS, persistence, roles, CRUD and import/export. Run `npm run check` and `npm run build` before deploying. Browser testing should cover a lead conversion, drag and keyboard stage moves, lost reason validation, completion of a follow-up, editing a quotation and the narrow-screen board.

## Current boundaries

- One configurable pipeline per organisation; multiple simultaneous pipelines are not implemented.
- Reminders appear in the agenda. Scheduled outbound email/SMS delivery, connected email sync and calendar integrations are not implemented.
- Custom fields are a validated flat JSON object; a visual custom-field designer and custom permission matrix are not implemented.
- Quotations have a line item editor. The shared PDF export is an internal printable document. Branded customer templates and public approval links remain future work.
- Sales reports are all-time. Cohort-based funnel analysis, month/year comparison selectors and sales forecasting beyond configured stage weighting are not implemented.
- No fabricated revenue is seeded. Demo opportunities begin open; move one to Won to see real closed-revenue reporting.

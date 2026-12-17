# Veyraform Connect

Veyraform Connect is a tenant-scoped shared inbox for WhatsApp conversations. It keeps conversations and messages as Veyraform records, with assignments, labels, private notes, keyword routing, template cataloguing, and provider delivery states.

## Local setup

Run `npm run dev` from the monorepo root. The seeded inbox is synthetic and is loaded by the portfolio seed command only when `DEMO_MODE=true` and `DEMO_PASSWORD` are configured. `CONNECT_DEMO_MODE=true` is a separate, explicit switch for recording simulated outbound messages; it never sends to Meta. Use the root `.env.example` for shared server settings and this app's `.env.example` only for Connect-specific settings.

For live Cloud API sending, configure `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and `WHATSAPP_API_VERSION` in the server secret store. Live sending requires the authenticated organization to have a `connect_channels` row whose `phone_number_id` exactly matches `WHATSAPP_PHONE_NUMBER_ID`. This prevents one tenant from sending on another tenant's number. Credentials are never stored in tenant records.

Register `https://<your-host>/webhooks/whatsapp` as the provider callback and subscribe to `messages`. Provision `connect_channels` through a protected deployment process with the organization ID, provider phone number ID, display number, and a high-entropy verification token. Set that same token in the provider webhook configuration. The app validates `X-Hub-Signature-256` against the untouched raw request body before parsing it. Channel mappings have tenant RLS policies. Migration `002_webhook_lookup.sql` adds two narrow `SECURITY DEFINER` lookup functions with a fixed search path and revokes public execution; grant them to the trusted runtime role after deployment, for example `GRANT EXECUTE ON FUNCTION public.connect_channel_tenant_for_phone(text), public.connect_verify_token_valid(text) TO veyraform;`.

## Implemented

- Durable tenant-scoped conversations and message history in the shared records store.
- Signed raw-body webhook verification, challenge verification, inbound message capture, inbound deduplication, and provider delivery status updates.
- Searchable inbox with status filters, assignment, labels, private notes, unread counts, and outbound text messages.
- Keyword rules that apply labels and assignments to inbound messages.
- A catalog of approved WhatsApp template metadata.
- Explicit opt-in demo sends, off by default.
- Server-configured n8n webhook runs with tenant-scoped execution records, bounded 10-second requests, retained HTTP failures, and manual retry capped at five attempts.

## Limits

- Provider onboarding and secure channel provisioning are operational tasks; there is no in-app credential editor.
- Outbound free-form text uses the Cloud API. Template records are a catalog only; template sends and variable substitution are not implemented. Meta's conversation-window rules and template approvals still apply.
- Webhooks support text and a readable fallback for other inbound message types. Media downloads, attachment rendering, interactive responses, opt-out handling, and complete template/status coverage are not implemented.
- Agent assignment accepts a name or user ID as free text; membership resolution and presence are not integrated.
- n8n execution requires `N8N_WEBHOOK_URL` and `N8N_TENANT_ID` matching the authenticated organization; the destination is never accepted from an API caller. URLs must use HTTPS outside local development. `N8N_WEBHOOK_TOKEN` is optional. Workflow actions carry a limited conversation snapshot and require manual triggering; inbound WhatsApp messages do not automatically trigger n8n. Only confirmed HTTP failures can be retried. Timeouts and connection failures are retained as `unknown`, because delivery may have succeeded, and cannot be retried through Connect.

## Security notes

Never place access tokens in seed data or browser code. Use HTTPS in production, rotate Meta credentials through the secrets manager, restrict database access, and provision one channel mapping per phone number ID. Webhook retries are idempotent per tenant and provider message ID.



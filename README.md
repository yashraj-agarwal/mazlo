# Mazlo

Astro website for an independent design and software studio. The home page, design catalogue and enquiry form use the silver, charcoal and red design. The work pages distinguish client projects, prototypes and studio concepts.

## Local development

Use Node.js 24 and run `npm ci`, `npm run dev` and `npm run check`. Run `npm run build` and `npm start` to check the production Node build locally. The original preview paths redirect to the corresponding public pages.

## Deployment

Use the Astro preset and Node.js 24.x on Vercel. The build selects the Vercel adapter when running there. The canonical site is `https://www.mazlo.co.in`, with `mazlo.co.in` redirecting to it. Canonical URLs, social metadata and the sitemap use the domain in `src/data/site-identity.json`. Submit `https://www.mazlo.co.in/sitemap-index.xml` in Search Console after deploying to the domain.

Public enquiries, privacy requests and studio alerts use `everything@mazlo.co.in` from `src/data/site-identity.json`. Set `PUBLIC_CONTACT_PHONE` to publish a phone number or `PUBLIC_BOOKING_URL` to offer an external scheduler alongside the booking calendar.

Set the server-only `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` on Vercel to enable bookings and database-backed enquiries. The first request creates `call_bookings` and `enquiries`. Local Node runs use `.data/contact.db` when those variables are unset. For a self-hosted Node deployment, mount a persistent writable directory and set `CONTACT_DATA_DIR` to its path, or use the remote database.

View upcoming reservations in `call_bookings`, which stores start times in UTC. The calendar offers 20-minute calls every day from 11:00 AM to 5:00 PM India time for the next 60 days, including today. The studio uses the saved email address to arrange how to join the call. Enquiries are saved to `enquiries` unless you configure an HTTPS receiver via `ENQUIRY_WEBHOOK_URL` and optionally `ENQUIRY_WEBHOOK_TOKEN`.

To email the studio after successful bookings and enquiries, set `RESEND_API_KEY` as a sensitive server variable and `NOTIFICATION_FROM_EMAIL` to a sender on a verified Resend domain. Alerts go to the inbox in `src/data/site-identity.json`. Replying to an alert addresses the visitor. If delivery still fails after retry, the submission stays accepted and the failure is recorded in the function logs. The studio sends its own meeting links.

The receiver gets JSON containing the enquiry fields, an ID and the receipt time. It should return 2xx after accepting the enquiry and deduplicate retries using the Idempotency-Key header. Both submission endpoints use per-process rate limiting. After configuring production, test a booking and an enquiry and verify that they reach the database or receiver.

## Assets

Portfolio captures use responsive WebP images. The catalogue uses the nine design references supplied for this project. The desktop glass intro adapts Zanwei Guo’s MIT-licensed [Glass Icon Reveal](https://github.com/zanwei/glass-icon-reveal). The licence is included beside the source. The glass intro plays when a new tab session starts on the homepage.

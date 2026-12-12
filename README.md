# Veyraform

Astro website for an independent design and software studio. The home page, design catalogue and enquiry form use the silver, charcoal and red design. The work pages distinguish client projects, prototypes and studio concepts.

## Local development

Use Node.js 24 and run `npm ci`, `npm run dev` and `npm run check`. Run `npm run build` and `npm start` to check the production Node build locally. The original preview paths redirect to the corresponding public pages.

## Deployment

Use the Astro preset and Node.js 24.x on Vercel. The build selects the Vercel adapter when running there. Set `PUBLIC_SITE_URL` for a custom production domain. It controls canonical URLs, social metadata and the sitemap. Submit `/sitemap-index.xml` in Search Console once the domain is verified.

Set `PUBLIC_CONTACT_EMAIL`, optionally `PUBLIC_CONTACT_PHONE` and `PUBLIC_PRIVACY_EMAIL`, and `PUBLIC_BOOKING_URL` if a scheduler is available. The enquiry form works with an HTTPS receiver configured via the server-only `ENQUIRY_WEBHOOK_URL` and optional `ENQUIRY_WEBHOOK_TOKEN`. Local development without a receiver validates the form and reports preview status. Production without a receiver returns an unavailable response. Confirm delivery with a real deployment test after setting the receiver.

The receiver gets JSON containing the enquiry fields, an ID and the receipt time. It should return 2xx after accepting the enquiry and deduplicate retries using the Idempotency-Key header. The endpoint uses per-process rate limiting. Review privacy copy against the actual providers and practices when changing data collection.

## Assets

Portfolio captures use responsive WebP images. The catalogue uses the nine design references supplied for this project. The desktop glass intro adapts Zanwei Guo’s MIT-licensed [Glass Icon Reveal](https://github.com/zanwei/glass-icon-reveal). The licence is included beside the source. Use `/?intro=replay` on the local dev server to review the animation again.

# Mazlo

Astro website for an independent design and software studio. The home page, design catalogue and enquiry form use the silver, charcoal and red design. The work pages distinguish client projects, prototypes and studio concepts.

## Local development

Use Node.js 26 and run `npm ci`, `npm run dev` and `npm run check`. Run `npm run build` and `npm start` to check the production Node build locally. The original preview paths redirect to the corresponding public pages.

## Deployment

Use the Astro preset on Vercel. The `engines.node` setting in `package.json` selects Node.js 26.x, and the build selects the Vercel adapter when running there. The canonical site is `https://www.mazlo.co.in`, with `mazlo.co.in` redirecting to it. Canonical URLs, social metadata and the sitemap use the domain in `src/data/site-identity.json`. Submit `https://www.mazlo.co.in/sitemap-index.xml` in Search Console after deploying to the domain.

## Contact forms

Project enquiries and discovery-call requests go directly to `everything@mazlo.co.in`, as set in `src/data/site-identity.json`. Set the server environment variables `RESEND_API_KEY` and `NOTIFICATION_FROM_EMAIL` using a sender from a verified Resend domain. Set `PUBLIC_CONTACT_PHONE` if you also want to publish a phone number.

The forms confirm submission after Resend accepts the email. Replies go to the visitor's email address. Call requests include a preferred date and time in India time. Confirm the actual time and send the meeting link by replying. The website forms require no database, booking calendar or enquiry webhook. Existing submissions in the previous contact database are unaffected.

## Assets

Portfolio captures use responsive WebP images. The catalogue uses the nine design references supplied for this project. The desktop glass intro adapts Zanwei Guo’s MIT-licensed [Glass Icon Reveal](https://github.com/zanwei/glass-icon-reveal). The licence is included beside the source. The glass intro plays when a new tab session starts on the homepage.

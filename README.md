# Mazlo

Astro website for an independent design and software studio. The home page, design catalogue and enquiry form use the silver, charcoal and red design. The work pages distinguish client projects, prototypes and studio concepts.

## Local development

Use Node.js 26 and run `npm ci`, `npm run dev` and `npm run check`. Run `npm run build` and `npm start` to check the production Node build locally. The original preview paths redirect to the corresponding public pages.

## Deployment

The site runs on Vercel. Every push to `main` runs the type check and tests in GitHub Actions (`.github/workflows/deploy.yml`) and then deploys to production. Pull requests run the checks only. The workflow needs three GitHub repository secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`. The `engines.node` setting selects Node.js 26.x. The canonical site is `https://www.mazlo.co.in`, with `mazlo.co.in` redirecting to it. Canonical URLs, social metadata and the sitemap use the domain in `src/data/site-identity.json`.

## Contact forms and leads

Project enquiries and discovery-call requests are posted by the server to an AWS Lambda function (`backend/handler.py`, Function URL set as `leadsEndpoint` in `src/data/site-identity.json`). It validates them and stores them in the DynamoDB table `mazlo-contact` in `ap-south-1`. If saving fails, the visitor is told to email `everything@mazlo.co.in`. No environment variables are needed.

`/admin.html` is the private leads dashboard (search, stats, CSV export). The Lambda checks the password against a salted PBKDF2 hash (`ADMIN_PASS_HASH` env var on the function) and issues a 12-hour signed token (`TOKEN_SECRET`). Credentials are never stored in this repo.

## Assets

Portfolio captures use responsive WebP images. The catalogue uses the nine design references supplied for this project. The desktop glass intro adapts Zanwei Guo’s MIT-licensed [Glass Icon Reveal](https://github.com/zanwei/glass-icon-reveal). The licence is included beside the source. The glass intro plays when a new tab session starts on the homepage.

# Veyraform

An Astro website for an independent software engineering agency. **Veyraform** is the working brand. The portfolio contains six client projects with desktop and mobile captures, alongside four labelled studio concepts.

## Run locally

Use Node.js 24 LTS.

```sh
npm ci
npm run dev
npm run check
npm run build
```

Astro prints the local URL, typically `http://localhost:4321/`. Public pages are prerendered. The Node adapter serves the build and handles the enquiry endpoint.

## Project structure

| Path | Contents |
| --- | --- |
| `src/pages/` | Home, services, solutions, work, about, contact, legal pages, and the enquiry endpoint |
| `src/components/` | Navigation, cards, native interface previews, enquiry form and other shared components |
| `src/data/brand.ts` | Working brand, logo, social links and primary CTA |
| `src/data/services.ts`, `src/data/solutions.ts`, `src/data/projects.ts` | Structured content and route data |
| `src/styles/` | Design tokens, component styles and responsive layouts |
| `public/` | Mark, social sharing card and responsive WebP hero artwork |

Add a service or project in its data file. Astro generates its detail route during the build.

## Configure and deploy

1. Update the brand settings in `src/data/brand.ts` and replace the assets referenced there when the identity is final. The social card contains the working wordmark and headline. Review the privacy and terms pages against the agency’s actual business details and data handling before publishing.
2. Set `PUBLIC_SITE_URL`, `PUBLIC_CONTACT_EMAIL`, and optionally `PUBLIC_CONTACT_PHONE` in the **build** environment. See `.env.example`. The site URL drives canonical links, social sharing URLs and the sitemap.
3. Build on a Node host with `npm ci` and `npm run build`, then run `npm start`. If building elsewhere, deploy the complete `dist/` directory with `package.json` and `package-lock.json`, run `npm ci --omit=dev` on the host, and start the server. Use the host’s assigned `PORT` and bind `HOST=0.0.0.0` when required. Serve the public domain over HTTPS, preserve the external host and scheme, and have the reverse proxy overwrite client-supplied forwarding headers.
4. Set `ENQUIRY_WEBHOOK_URL` and, if required by your receiver, `ENQUIRY_WEBHOOK_TOKEN` in the **server runtime** environment. Send a test enquiry from the deployed domain and confirm it reaches the intended inbox or storage.

## Deploy on Vercel

Import this repository with the Astro framework preset and keep the default build and output settings. Select Node.js 24.x in the Vercel project settings. The build selects the Vercel adapter automatically and deploys the enquiry route as a function. Leave Vercel’s system environment variables exposed to the build.

Set `PUBLIC_SITE_URL` if you use a custom domain, and add your contact and webhook variables under the project’s Environment Variables settings. Redeploy after changing them.

## Enquiry delivery

The server POSTs JSON to the configured HTTPS webhook. A receiver can use the payload to create a CRM lead, store the enquiry, or send it to an inbox. Set it to return a 2xx response after accepting the enquiry. The optional token is sent as a Bearer credential. Use the `Idempotency-Key` header or the matching `id` to deduplicate retries of the same browser submission.

```text
id, receivedAt, name, email, company, service, budget, message, method, phone
```

Service and budget use the stable option values in `src/data/enquiry.ts`. Optional blank fields are empty strings. The endpoint validates allowed values and field lengths, checks request origin and content size, includes a honeypot and limits attempts per client per Node process. For multi-instance hosting, configure shared rate limiting at the public proxy or gateway.

Local development without a webhook validates the enquiry and displays explicit preview feedback. For local integration testing, development also accepts a loopback HTTP receiver. A production build without a webhook returns an unavailable response. The public contact email, once configured, is shown alongside the form and in the footer.

## Visual references

The four supplied screenshots define the visual direction for the wave, floating interfaces, service cards, workflow and consultation panel. The reference sites inform service terminology and business messaging. [Kriyax](https://kriyax.app/index.html) · [The Manki](https://themanki.com/) · [Aeronyx portfolio](https://pranav-portfolio-2026.vercel.app/)

The hero light-wave artwork was generated with built-in ImageGen and optimized as `public/cobalt-wave-768.webp` and `public/cobalt-wave-1536.webp`. The dashboards and workflow illustrations are authored in HTML, CSS and SVG.

Stockroom’s sample catalogue uses cropped WebP photographs under the [Pexels License](https://www.pexels.com/license/). [Canvas tote by Brando.ltd](https://www.pexels.com/photo/plain-tote-bag-9869067/) · [Desk supplies by Jean Haifa](https://www.pexels.com/photo/organized-office-desk-with-supplies-33619266/) · [Notebook by Benedetta Marchi](https://www.pexels.com/photo/a-pen-and-a-notebook-on-a-table-5104576/) · [Travel pouch by Deniz Gezer](https://www.pexels.com/photo/holiday-essentials-27685202/)

<details>
<summary>Hero artwork prompt</summary>

Create a wide landscape 3:2 background texture for the hero of a high-end software engineering studio. A cinematic abstract optical scene, a single broad sweeping ribbon of refracted electric-cobalt and ice-blue light grazing the rim of a huge black glass surface at a very low angle. The wave starts low at left, rises softly toward the right edge, flows across the full width in the lower half. Layers of deep blue and a little fine film grain give it the realism of an optical photograph. The upper 45 percent is smooth near-black midnight navy with generous uninterrupted negative space. Brightest highlight is a narrow pale-blue luminous edge near lower center/right, blooming to rich #1d4dff and deep #07132b. Keep large dark areas, atmospheric and minimalist. The result will be used behind real HTML interface windows. Fill the image edge to edge. No lettering, objects, stars, particles, grids, icons, screens, borders or watermark.

</details>

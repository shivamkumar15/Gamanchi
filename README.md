# Gamanchi's

The storefront is a Vite/React static site; the admin panel's API is a Cloudflare
Pages Function backed by free D1 (state) and KV (uploaded images). GitHub Pages
and Shopify are no longer used.

## Local development

```sh
npm install
npm run server          # Express API + fs storage on :3001
npm run dev             # Vite on :3000, proxies /api to :3001
```

Local admin login needs a **new** hash (the old scrypt hashes no longer work):

```sh
npm run admin:hash -- "your-password"
# put the pbkdf2$... output in .env.local as ADMIN_PASSWORD_HASH
```

## Deploy to Cloudflare (free plan)

### 1. Create the free storage

Run once from this folder:

```sh
npx wrangler login
npx wrangler d1 create gamanchi
npx wrangler kv namespace create MEDIA
```

Copy the `database_id` and `id` from the output into `wrangler.toml`
(replacing the two `REPLACE_WITH_...` placeholders), then:

```sh
npx wrangler d1 execute gamanchi --remote --file=schema.sql
npm run seed:cloud                          # reads data/*.json
npx wrangler d1 execute gamanchi --remote --file=data/seed.sql
```

Skip the seed commands if you want the built-in default content instead.
`data/seed.sql` is generated locally and is not committed.

### 2. Connect GitHub to Cloudflare Workers

Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository** → select `shivamkumar15/Gamanchi`.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `bun run build` (or `npm ci && npm run build`) |
| Deploy command | `npx wrangler deploy` |

`wrangler.toml` configures `server/worker.ts` as the Worker entrypoint, serves `dist/` via Cloudflare Workers Static Assets (`single-page-application` routing, running the Worker first for `/api/*`), and supplies the D1/KV bindings and non-secret variables. Every push to `main` redeploys automatically.

### 3. Set the secrets (after the Worker exists)

```sh
npm run admin:hash -- "your-admin-password"   # paste output below
npx wrangler secret put ADMIN_PASSWORD_HASH
npx wrangler secret put SESSION_SECRET       # e.g. openssl rand -hex 32
```

### 4. Cashfree & Shiprocket

Set these Worker secrets (same values go in `.env.local` for local Express dev):

```sh
# Cashfree (Payments)
npx wrangler secret put CASHFREE_APP_ID
npx wrangler secret put CASHFREE_SECRET_KEY
# CASHFREE_ENV defaults to "production" in wrangler.toml (use "sandbox" in .env.local for test mode)

# Shiprocket (Shipping)
npx wrangler secret put SHIPROCKET_EMAIL
npx wrangler secret put SHIPROCKET_PASSWORD
npx wrangler secret put SHIPROCKET_PICKUP_LOCATION
# optional: SHIPROCKET_CHANNEL, defaults to Manual
```

- **Cashfree checkout & webhook:** Shoppers pay via `#/checkout` using the Cashfree JS v3 modal, verified server-side via `/api/checkout/verify` and `/api/checkout/webhook` (HMAC-SHA256 signature verification). Set your Cashfree webhook URL to `https://gamanchis.com/api/checkout/webhook`.
- **Shiprocket dispatch & admin sync:** In the Admin panel (`/#/admin`), open any order under **Orders & Fulfillment** and click **Create Shiprocket Shipment** (or `POST /api/admin/orders/:id/ship`). This logs in to Shiprocket, creates an ad-hoc order, stores `shipmentId`, `shiprocketOrderId`, `awb`, `courier`, and `trackingUrl` on the order in D1, and sets its status to `Shipped`. A second call for the same order returns 409. Optional dimensions (`length`, `breadth`, `height`, `weight`) default to 10×10×5 cm / 0.5 kg. Admin edits then sync automatically on save (`PATCH /api/admin/orders/:id`): marking an order **Cancelled** cancels it in Shiprocket (by AWB, else by Shiprocket order id), marking it **Shipped** creates the shipment, and editing customer/shipping details pushes an ad-hoc update (only possible before an AWB is assigned). If Shiprocket is unconfigured or a call fails, the admin save still succeeds and the error is stored as `shipment.syncError` (shown in the order modal) — retry anytime with **Sync with Shiprocket** (`POST /api/admin/orders/:id/sync`), which also pulls the carrier tracking status back into admin (e.g. Delivered). Products already sync one-way: `GET /api/shiprocket/products|collections` serves the live admin catalog.

### 5. Point gamanchis.com at Cloudflare

1. Cloudflare dashboard → **Add a site** → `gamanchis.com` → **Free plan** →
   scan existing DNS records.
2. Copy the two nameservers Cloudflare gives you. In GoDaddy →
   **My Domains → DNS → Manage DNS records → Nameservers**, replace them with
   Cloudflare's and save. Activation can take up to 24 hours.
3. Back in Cloudflare → your `gamanchi` Worker → **Settings → Domains & Routes → Add → Custom domain** → add
   `gamanchis.com` and `www.gamanchis.com`. Delete any old Shopify `www` CNAME record if present.
4. Set SSL to **Full (Strict)**. Cloudflare issues the certificate.

The admin panel is at `https://gamanchis.com/#/admin`.

## Notes

- D1 free tier: 5M rows read/month, 10 GB. KV free tier: 100k reads and 1k
  writes/day — product/content edits are single writes, so this is plenty for
  an admin panel. Uploaded images are capped at 5 MB each.
- There is no Shopify dependency now. All catalog images are bundled locally in
  `src/assets/images/editorial/` and checkout uses Cashfree PG v3.

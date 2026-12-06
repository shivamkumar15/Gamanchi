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

### 2. Connect GitHub to Cloudflare Pages

Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** →
**Connect to Git** → select `shivamkumar15/Gamanchi` → **Begin setup**.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Build command | `npm ci && npm run build` |
| Build output directory | `dist` |
| Environment variable | `NODE_VERSION` = `22` |

`wrangler.toml` supplies the D1/KV bindings, `nodejs_compat`, and the non-secret
variables. Every push to `main` redeploys automatically; the old GitHub Pages
workflow was removed.

### 3. Set the secrets (after the project exists)

```sh
npm run admin:hash -- "your-admin-password"   # paste output below
npx wrangler pages secret put ADMIN_PASSWORD_HASH --project-name gamanchi
npx wrangler pages secret put SESSION_SECRET --project-name gamanchi  # e.g. openssl rand -hex 32
```

Redeploy once from the Pages dashboard so the new secrets are picked up.

### 4. Cashfree & Shiprocket

Set these Pages secrets (same values go in `.env.local` for local Express dev):

```sh
# Cashfree (Payments)
npx wrangler pages secret put CASHFREE_APP_ID --project-name gamanchi
npx wrangler pages secret put CASHFREE_SECRET_KEY --project-name gamanchi
# CASHFREE_ENV defaults to "production" in wrangler.toml (use "sandbox" in .env.local for test mode)

# Shiprocket (Shipping)
npx wrangler pages secret put SHIPROCKET_EMAIL --project-name gamanchi
npx wrangler pages secret put SHIPROCKET_PASSWORD --project-name gamanchi
npx wrangler pages secret put SHIPROCKET_PICKUP_LOCATION --project-name gamanchi
# optional: SHIPROCKET_CHANNEL, defaults to Manual
```

- **Cashfree checkout & webhook:** Shoppers pay via `#/checkout` using the Cashfree JS v3 modal, verified server-side via `/api/checkout/verify` and `/api/checkout/webhook` (HMAC-SHA256 signature verification). Set your Cashfree webhook URL to `https://gamanchis.com/api/checkout/webhook`.
- **Shiprocket dispatch:** In the Admin panel (`/#/admin`), open any order under **Orders & Fulfillment** and click **Create Shiprocket Shipment** (or `POST /api/admin/orders/:id/ship`). This logs in to Shiprocket, creates an ad-hoc order, stores `shipmentId`, `awb`, `courier`, and `trackingUrl` on the order in D1, and sets its status to `Shipped`. A second call for the same order returns 409. Optional dimensions (`length`, `breadth`, `height`, `weight`) default to 10×10×5 cm / 0.5 kg.

### 5. Point gamanchis.com at Cloudflare

1. Cloudflare dashboard → **Add a site** → `gamanchis.com` → **Free plan** →
   scan existing DNS records.
2. Copy the two nameservers Cloudflare gives you. In GoDaddy →
   **My Domains → DNS Management → Nameservers → Custom**, replace them with
   Cloudflare's and save. Activation can take up to 24 hours.
3. Back in Cloudflare → your Pages project → **Custom domains** → add
   `gamanchis.com` and `www.gamanchis.com`. Delete any old Shopify A record at
   the root if Cloudflare flags a conflict.
4. Set SSL to **Full (Strict)**. Cloudflare issues the certificate.

The admin panel is at `https://gamanchis.com/#/admin`.

## Notes

- D1 free tier: 5M rows read/month, 10 GB. KV free tier: 100k reads and 1k
  writes/day — product/content edits are single writes, so this is plenty for
  an admin panel. Uploaded images are capped at 5 MB each.
- There is no Shopify dependency now. All catalog images are bundled locally in
  `src/assets/images/editorial/` and checkout uses Cashfree PG v3.

<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/4146a321-794f-4ec9-a227-a87e31c69c6e

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Shop, cart and payments

The site sells directly from the existing Shopify store (`gamanchis.com`):

- `#/shop` loads the live catalog from Shopify's public `products.json` (no API key, no build-time copy).
- The cart lives in the browser (`localStorage`) with quantity edits, removal and a running subtotal.
- **Checkout** hands the line items to Shopify through a cart permalink, so Shopify recalculates prices, stock, shipping and taxes and records the order in your admin. Checkout is Shopify-hosted (required for Shopify payment apps such as Cashfree); everything before it happens on this site.

### Enable Cashfree

1. Shopify admin → Settings → Payments → Additional payment methods → search **Cashfree Payments** (or install the Cashfree app from the Shopify App Store).
2. Connect your Cashfree merchant account (start in test mode).
3. Place a test order from `#/shop`; Cashfree should appear on the Shopify checkout page.

No Cashfree keys belong in this repo: payments run on Shopify's checkout, so card/UPI data never touches this site. A fully custom Cashfree checkout would need a server for order creation and webhook verification; this setup avoids that.

The story page product labels add to the same cart. Variant ids live in `src/lib/emberleaf-data.ts`; the shop page lists whatever is in the store's "All products" collection.

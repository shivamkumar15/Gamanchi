# Gamanchi's

The storefront is a static site on GitHub Pages. The admin panel's API is an Express
server — GitHub Pages cannot run it, so `POST /api/login` there returns 405. Deploy the
server separately and point the Pages build at it.

## 1. Deploy the admin API

Run on any Node host (Render, Railway, Fly, a VPS). It serves the built `dist/` too.

```sh
npm install --include=dev   # tsx runs the server, so dev dependencies are required
npm run build
npm start                   # listens on $PORT, default 3000 in production
```

Set these environment variables on the host (never commit them):

| Variable | Value |
| --- | --- |
| `ADMIN_USER` | admin username (default `admin`) |
| `ADMIN_PASSWORD_HASH` | `npm run admin:hash -- "your-password"` |
| `SESSION_SECRET` | long random string; keeps sessions valid across restarts |
| `ALLOWED_ORIGINS` | `https://shivamkumar15.github.io` (add more, comma-separated) |
| `PORT` | optional, default 3000 in production |

Data is written to `data/` — mount a persistent volume there if the host has an
ephemeral filesystem.

## 2. Point GitHub Pages at the API

In the repository settings, add a secret `VITE_API_BASE` with the deployed API's
origin, e.g. `https://gamanchi-admin.onrender.com` (no trailing slash), then re-run the
Deploy to GitHub Pages workflow. Vite bakes it into the bundle at build time.

Local development needs neither variable: `npm run dev` proxies `/api` to the server
started by `npm run server` on port 3001.

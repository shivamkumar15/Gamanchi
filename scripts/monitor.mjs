// Uptime monitor: polls the live site's health endpoint + homepage + content API.
// On failure it posts to ALERT_WEBHOOK_URL (Slack/Discord/generic JSON webhook)
// and, with RUN_ONCE=1, exits 1 so CI (see .github/workflows/uptime.yml) goes red.
//
// Local long-run:  ALERT_WEBHOOK_URL=... node scripts/monitor.mjs
// CI once:         RUN_ONCE=1 node scripts/monitor.mjs
// Env: SITE_URL (default https://gamanchis.com), INTERVAL_MS (default 30000),
//      ALERT_WEBHOOK_URL, TIMEOUT_MS (default 10000)

const SITE_URL = (process.env.SITE_URL ?? 'https://gamanchis.com').replace(/\/$/, '');
const INTERVAL_MS = Number(process.env.INTERVAL_MS ?? 30_000);
const TIMEOUT_MS = Number(process.env.TIMEOUT_MS ?? 10_000);
const RUN_ONCE = process.env.RUN_ONCE === '1';
const WEBHOOK = process.env.ALERT_WEBHOOK_URL ?? '';

const CHECKS = [
  { name: 'health (deep)', path: '/api/health?deep=1' },
  { name: 'homepage', path: '/' },
  { name: 'content api', path: '/api/content' },
];

async function checkOnce() {
  const failures = [];
  for (const { name, path } of CHECKS) {
    const start = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${SITE_URL}${path}`, { signal: controller.signal, redirect: 'follow' });
      // Drain body so the connection is clean; content/health are tiny.
      await res.text().catch(() => '');
      if (!res.ok) failures.push(`${name} ${path} -> HTTP ${res.status}`);
      else console.log(`ok ${name} (${Date.now() - start}ms)`);
    } catch (err) {
      failures.push(`${name} ${path} -> ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  return failures;
}

async function alert(failures) {
  const text = `Gamanchi site DOWN (${SITE_URL}): ${failures.join('; ')}`;
  console.error(`ALERT ${text}`);
  if (!WEBHOOK) return;
  try {
    await fetch(WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, content: text, failures }),
    });
  } catch (err) {
    console.error(`alert webhook failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function main() {
  for (;;) {
    const failures = await checkOnce();
    if (failures.length > 0) await alert(failures);
    if (RUN_ONCE) process.exit(failures.length > 0 ? 1 : 0);
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
  }
}

main();

// Fixed-window rate limiter keyed by client IP (Node & Workers share this).
// In-memory means per-process/per-isolate best effort; Cloudflare's edge
// rate-limit rule is the hard backstop (see REPORT in the load-test output notes).
export class RateLimiter {
  private hits = new Map<string, { count: number; until: number }>();

  constructor(
    private limit: number,
    private windowMs: number,
    private maxKeys = 10_000,
  ) {}

  /** Records one hit. Returns milliseconds until the window resets when blocked, else null. */
  hit(key: string, now = Date.now()): number | null {
    this.sweep(now);
    const entry = this.hits.get(key);
    if (!entry || entry.until <= now) {
      this.hits.set(key, { count: 1, until: now + this.windowMs });
      return null;
    }
    entry.count += 1;
    return entry.count > this.limit ? entry.until - now : null;
  }

  // Keeps the map bounded when bots rotate IPs: drop expired first, then oldest.
  private sweep(now: number): void {
    if (this.hits.size <= this.maxKeys) return;
    for (const [key, entry] of this.hits) {
      if (entry.until <= now) this.hits.delete(key);
    }
    if (this.hits.size <= this.maxKeys) return;
    for (const key of this.hits.keys()) {
      if (this.hits.size <= this.maxKeys) break;
      this.hits.delete(key);
    }
  }
}

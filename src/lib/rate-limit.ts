import type { NextRequest } from "next/server";

interface BucketEntry {
  timestamps: number[];
}

const store = new Map<string, BucketEntry>();
let lastPruneAt = 0;

function pruneStaleEntries(now: number) {
  if (now - lastPruneAt < 60_000) return;
  lastPruneAt = now;
  const cutoff = now - 3_600_000;
  for (const [k, entry] of store.entries()) {
    const recent = entry.timestamps.filter((t) => t > cutoff);
    if (recent.length === 0) {
      store.delete(k);
    } else {
      entry.timestamps = recent;
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * In-memory sliding-window rate limiter keyed by scope + client IP (and optional identifier).
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  pruneStaleEntries(now);

  const windowStart = now - windowMs;
  const existing = store.get(key);
  const recent = existing ? existing.timestamps.filter((t) => t > windowStart) : [];

  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, { timestamps: recent });
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  recent.push(now);
  store.set(key, { timestamps: recent });
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSec: 0,
  };
}

/**
 * Extract client IP behind our Caddy reverse proxy (prefers X-Real-IP set by Caddy).
 */
export function getClientIp(req: NextRequest): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return "unknown";
}

// ============================================================================
//  Redis-based sliding-window rate limiter.
//
//  WHY: protects the API + LLM costs from abuse/bursts. Every API route calls
//  this before doing expensive work. We use a fixed-window counter keyed by
//  client identifier (IP) + route name, with an atomic INCR + EXPIRE.
//
//  Returns { allowed, remaining, resetSeconds } so the caller can set headers
//  and return a clean 429 with a graceful UI message.
// ============================================================================
import { getRedis } from "./redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  resetSeconds: number;
}

export async function rateLimit(
  identifier: string,
  routeName: string,
  limit = 20, // max requests
  windowSeconds = 60, // per window
): Promise<RateLimitResult> {
  const redis = getRedis();
  const key = `ratelimit:${routeName}:${identifier}`;

  // INCR returns the new count. On the first hit (count === 1) we set the TTL,
  // which starts the fixed window.
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, windowSeconds);
  }

  const ttl = await redis.ttl(key);
  const resetSeconds = ttl > 0 ? ttl : windowSeconds;

  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    limit,
    resetSeconds,
  };
}

// Best-effort client identifier from request headers (works behind Vercel/CF).
export function getClientId(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "anonymous";
}

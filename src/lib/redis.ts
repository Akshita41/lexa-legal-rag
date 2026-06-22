// ============================================================================
//  Shared ioredis connection.
//
//  BullMQ requires `maxRetriesPerRequest: null` on its connection, so we use
//  the same setting everywhere to keep one consistent client. This single
//  connection backs both the queue and the Redis-based rate limiter.
// ============================================================================
import IORedis, { Redis } from "ioredis";

let cached: Redis | null = null;

export function getRedis(): Redis {
  if (cached) return cached;
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("Missing REDIS_URL env var");
  cached = new IORedis(url, {
    maxRetriesPerRequest: null, // required by BullMQ
    enableReadyCheck: false,
  });
  return cached;
}

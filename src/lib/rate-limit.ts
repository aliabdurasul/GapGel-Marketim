import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

function getRedis() {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

const redis = getRedis();

function makeRatelimit(requests: number, window: `${number} ${"s" | "m" | "h" | "d"}`) {
  if (!redis) return null;
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(requests, window),
    analytics: false,
  });
}

export const rateLimits = {
  /** Email OTP requests: 3 per 3 minutes per email */
  otp: makeRatelimit(3, "3 m"),
  /** Order creation: 5 per minute per userId */
  orderCreate: makeRatelimit(5, "1 m"),
  /** General API mutations: 60 per minute per userId */
  api: makeRatelimit(60, "1 m"),
  /** Signup: 5 per 10 minutes per IP */
  signup: makeRatelimit(5, "10 m"),
};

export type RateLimitKey = keyof typeof rateLimits;

/**
 * Check rate limit. Returns { success: true } or { success: false, retryAfter }.
 * Falls back to allowing all requests if Redis is not configured.
 */
export async function checkRateLimit(
  key: RateLimitKey,
  identifier: string
): Promise<{ success: boolean; retryAfter?: number }> {
  const limiter = rateLimits[key];
  if (!limiter) return { success: true };

  const result = await limiter.limit(identifier);
  if (result.success) return { success: true };

  const retryAfter = Math.ceil((result.reset - Date.now()) / 1000);
  return { success: false, retryAfter };
}

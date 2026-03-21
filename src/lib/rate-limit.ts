import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// Create Redis client from environment variables
const redis = Redis.fromEnv();

// Different limits for different endpoints
export const rateLimits = {
  // Strict: 5 requests per minute for AI chat (expensive)
  chat: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '1 m'),
    analytics: true,
  }),
  
  // Moderate: 100 requests per minute for reads
  read: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '1 m'),
    analytics: true,
  }),
  
  // Lenient: 1000 requests per 10 minutes for general
  general: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(1000, '10 m'),
    analytics: true,
  }),
};

export type RateLimitType = keyof typeof rateLimits;

export async function rateLimit(
  identifier: string,
  type: RateLimitType = 'general'
) {
  return rateLimits[type].limit(identifier);
}

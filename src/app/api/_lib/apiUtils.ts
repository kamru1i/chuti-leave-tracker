import { NextRequest } from 'next/server';

export function getCorsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, DELETE',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim() || '127.0.0.1';
  }
  return request.headers.get('x-real-ip') || '127.0.0.1';
}

export interface RateLimiter {
  isLimited: (key: string) => boolean;
}

const MAX_TRACKED_KEYS = 5000;

export function createSlidingWindowRateLimiter(
  windowMs: number,
  maxRequests: number
): RateLimiter {
  const store = new Map<string, number[]>();

  return {
    isLimited(key: string): boolean {
      const now = Date.now();

      // Periodically prune stale entries so memory stays bounded in long-lived instances
      if (store.size > MAX_TRACKED_KEYS) {
        for (const [entryKey, timestamps] of store) {
          const fresh = timestamps.filter((t) => now - t < windowMs);
          if (fresh.length === 0) {
            store.delete(entryKey);
          } else {
            store.set(entryKey, fresh);
          }
        }
      }

      const existing = store.get(key);
      if (!existing) {
        store.set(key, [now]);
        return false;
      }

      const timestamps = existing.filter((t) => now - t < windowMs);
      if (timestamps.length >= maxRequests) {
        store.set(key, timestamps);
        return true;
      }

      timestamps.push(now);
      store.set(key, timestamps);
      return false;
    },
  };
}

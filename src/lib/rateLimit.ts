/**
 * Lightweight in-memory rate limiter (fixed window).
 *
 * NOTE: state lives per serverless instance, so this is best-effort — it blunts
 * abuse and accidental request storms but is not a distributed guarantee. A
 * shared store (e.g. Upstash Redis) is the production-grade upgrade.
 */

interface Bucket {
    count: number;
    resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
    allowed: boolean;
    remaining: number;
    /** Seconds until the window resets — only meaningful when `allowed` is false. */
    retryAfterSec: number;
}

/**
 * Record a hit for `key` and report whether it is within `limit` per `windowMs`.
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
    const now = Date.now();

    // Opportunistic cleanup of expired buckets to bound memory growth.
    if (buckets.size > 5000) {
        for (const [k, b] of buckets) {
            if (now >= b.resetAt) buckets.delete(k);
        }
    }

    const bucket = buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
    }

    bucket.count++;
    if (bucket.count > limit) {
        return { allowed: false, remaining: 0, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
    }
    return { allowed: true, remaining: limit - bucket.count, retryAfterSec: 0 };
}

/** Best-effort client identifier derived from proxy headers. */
export function clientKey(req: Request): string {
    const xff = req.headers.get('x-forwarded-for');
    if (xff) return xff.split(',')[0].trim();
    return req.headers.get('x-real-ip') || 'unknown';
}

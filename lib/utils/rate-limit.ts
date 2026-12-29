/**
 * Lightweight in-memory rate limiter for testing/prototype deployments.
 * Prevents accidental or abusive exhaustion of Groq / Gemini API credits.
 */

interface RateBucket {
  count: number;
  resetAt: number;
}

const ipBuckets = new Map<string, RateBucket>();
const globalBuckets = new Map<string, RateBucket>();

export interface RateLimitConfig {
  bucketKey: string;
  maxPerIp: number;
  ipWindowMs: number;
  maxGlobal: number;
  globalWindowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  reason?: string;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "local-client";
}

function checkBucket(
  store: Map<string, RateBucket>,
  key: string,
  limit: number,
  windowMs: number,
  now: number
): { ok: boolean; remaining: number; retryAfterSeconds: number } {
  const existing = store.get(key);
  if (!existing || now >= existing.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return {
      ok: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    ok: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function checkRateLimit(
  ip: string,
  config: RateLimitConfig,
  now: number = Date.now()
): RateLimitResult {
  const ipKey = `${config.bucketKey}:ip:${ip}`;
  const globalKey = `${config.bucketKey}:global`;

  const globalCheck = checkBucket(
    globalBuckets,
    globalKey,
    config.maxGlobal,
    config.globalWindowMs,
    now
  );
  if (!globalCheck.ok) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: globalCheck.retryAfterSeconds,
      reason:
        "Testing quota cap reached for this prototype. Please use the 3 built-in Demo Scenarios or try again later.",
    };
  }

  const ipCheck = checkBucket(
    ipBuckets,
    ipKey,
    config.maxPerIp,
    config.ipWindowMs,
    now
  );
  if (!ipCheck.ok) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: ipCheck.retryAfterSeconds,
      reason: `Rate limit exceeded (${config.maxPerIp} requests per window for testing). Retry in ${ipCheck.retryAfterSeconds}s or use the 3 Demo Scenarios.`,
    };
  }

  return {
    allowed: true,
    remaining: ipCheck.remaining,
    retryAfterSeconds: ipCheck.retryAfterSeconds,
  };
}

export function resetRateLimitsForTest() {
  ipBuckets.clear();
  globalBuckets.clear();
}

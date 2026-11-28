const WINDOW_MS = 10 * 60 * 1000
const MAX_ATTEMPTS = 12
const MAX_BUCKETS = 5000

type Attempt = {
  count: number
  resetAt: number
}

const attempts = new Map<string, Attempt>()
const buckets = new Map<string, Attempt>()

function cleanup(map: Map<string, Attempt>, now: number) {
  if (map.size < MAX_BUCKETS) {
    return
  }

  for (const [key, value] of map) {
    if (value.resetAt <= now) {
      map.delete(key)
    }
  }
}

export function checkRequestRateLimit(
  key: string,
  limit: number,
  windowMs: number
) {
  const now = Date.now()
  cleanup(buckets, now)

  let bucket = buckets.get(key)

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs }
    buckets.set(key, bucket)
  }

  bucket.count += 1

  if (bucket.count > limit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
      remaining: 0,
    }
  }

  return {
    allowed: true,
    retryAfter: 0,
    remaining: Math.max(0, limit - bucket.count),
  }
}

export function checkLoginRateLimit(key: string) {
  const now = Date.now()
  cleanup(attempts, now)

  const current = attempts.get(key)

  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 0, resetAt: now + WINDOW_MS })
    return { allowed: true, retryAfter: 0 }
  }

  if (current.count >= MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    }
  }

  return { allowed: true, retryAfter: 0 }
}

export function recordLoginFailure(key: string) {
  const now = Date.now()
  const current = attempts.get(key)

  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return
  }

  current.count += 1
}

export function clearLoginFailures(key: string) {
  attempts.delete(key)
}

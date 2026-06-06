import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

// Lazily initialised — avoids crashing the module when env vars are missing (dev).
let ratelimit: Ratelimit | null = null

function getRateLimiter(): Ratelimit | null {
  const url   = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || url.includes('placeholder') || !token || token.includes('placeholder')) {
    return null // Dev: rate limiting disabled
  }
  if (!ratelimit) {
    ratelimit = new Ratelimit({
      redis:     Redis.fromEnv(),
      limiter:   Ratelimit.slidingWindow(30, '60 s'),
      analytics: false,
      prefix:    'salvorias:rl',
    })
  }
  return ratelimit
}

export async function checkRateLimit(identifier?: string): Promise<NextResponse | null> {
  const rl = getRateLimiter()
  if (!rl) return null  // Dev pass-through

  const h = await headers()
  const ip = identifier ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? h.get('x-real-ip') ?? 'anonymous'

  const { success, limit, remaining, reset } = await rl.limit(ip)

  if (!success) {
    return NextResponse.json(
      { error: 'Too many requests — please slow down', retryAfter: Math.ceil((reset - Date.now()) / 1000) },
      {
        status: 429,
        headers: {
          'X-RateLimit-Limit':     String(limit),
          'X-RateLimit-Remaining': String(remaining),
          'Retry-After':           String(Math.ceil((reset - Date.now()) / 1000)),
        },
      }
    )
  }
  return null
}

// Stricter limiter for write operations (orders, vendor apply, etc.)
let writeLimiter: Ratelimit | null = null

export async function checkWriteRateLimit(userId: string): Promise<NextResponse | null> {
  const url   = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || url.includes('placeholder') || !token || token.includes('placeholder')) return null

  if (!writeLimiter) {
    writeLimiter = new Ratelimit({
      redis:   Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(10, '60 s'),
      prefix:  'salvorias:rl:write',
    })
  }

  const { success, reset } = await writeLimiter.limit(userId)
  if (!success) {
    return NextResponse.json(
      { error: 'Too many requests', retryAfter: Math.ceil((reset - Date.now()) / 1000) },
      { status: 429 }
    )
  }
  return null
}

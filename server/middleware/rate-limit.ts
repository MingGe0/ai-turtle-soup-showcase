import type { RequestHandler } from 'express'
import { HttpError } from '../errors/http-error'

type RateLimiterConfig = {
  windowMs: number
  maxRequests: number
}

export function createRateLimiter(config: RateLimiterConfig): RequestHandler {
  const requestsByKey = new Map<string, number[]>()

  return (request, _response, next) => {
    const now = Date.now()
    const clientIp = request.ip || request.socket.remoteAddress || 'unknown'
    const pathKey = request.baseUrl
      ? `${request.baseUrl}${request.path}`
      : request.originalUrl || request.url
    const key = `${clientIp}:${pathKey}`
    const recentTimestamps =
      requestsByKey
        .get(key)
        ?.filter((timestamp) => now - timestamp < config.windowMs) ?? []

    if (recentTimestamps.length >= config.maxRequests) {
      next(new HttpError(429, 'RATE_LIMITED', '请求过于频繁，请稍后再试。'))
      return
    }

    recentTimestamps.push(now)
    requestsByKey.set(key, recentTimestamps)
    next()
  }
}

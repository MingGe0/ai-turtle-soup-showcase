import { randomUUID } from 'node:crypto'
import type { RequestHandler } from 'express'

export type RequestLogEntry = {
  requestId: string
  method: string
  path: string
  statusCode: number
  durationMs: number
}

export function createRequestLogger(
  logger: (entry: RequestLogEntry) => void = (entry) => console.info(entry),
): RequestHandler {
  return (request, response, next) => {
    const startedAt = Date.now()
    const requestIdHeader = request.headers['x-request-id']
    const requestId =
      typeof requestIdHeader === 'string' && requestIdHeader.trim()
        ? requestIdHeader.trim()
        : randomUUID()

    response.setHeader('x-request-id', requestId)
    response.on('finish', () => {
      logger({
        requestId,
        method: request.method,
        path: request.originalUrl || request.url,
        statusCode: response.statusCode,
        durationMs: Date.now() - startedAt,
      })
    })

    next()
  }
}

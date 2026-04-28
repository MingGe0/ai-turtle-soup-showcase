import cors from 'cors'
import express from 'express'
import { readServerEnv } from './config/env'
import { errorHandler } from './middleware/error-handler'
import { createRateLimiter } from './middleware/rate-limit'
import { createRequestLogger } from './middleware/request-logger'
import { SQLiteSessionRepository } from './repositories/session-repository'
import { createCasesRouter } from './routes/cases'
import { createGameRouter } from './routes/game'
import { createHealthRouter } from './routes/health'
import { HttpAiProvider } from './services/ai-provider'
import { MemoryGameService } from './services/game-service'
import { GameOrchestrator } from './services/game-orchestrator'
import type { GameService } from './types'

type GameServiceOverrides = Pick<
  GameService,
  | 'listCases'
  | 'getCaseById'
  | 'startGame'
  | 'getSession'
  | 'sendMessage'
  | 'revealGame'
  | 'reviewGame'
>

function createDefaultGameService(): GameService {
  const env = readServerEnv()
  const aiProvider = new HttpAiProvider({
    apiKey: env.apiKey,
    baseUrl: env.baseUrl,
    model: env.model,
    timeoutMs: env.aiTimeoutMs,
  })
  const sessionRepository = new SQLiteSessionRepository(env.sessionStorePath)
  const retentionWindowMs = env.sessionRetentionDays * 24 * 60 * 60 * 1000

  sessionRepository.cleanupExpired(Date.now() - retentionWindowMs)

  return new MemoryGameService(
    sessionRepository,
    new GameOrchestrator(aiProvider),
  )
}

export function createApp(gameServiceOverrides?: Partial<GameServiceOverrides>) {
  const env = readServerEnv({ requireAi: !gameServiceOverrides })
  const app = express()
  const gameService = gameServiceOverrides
    ? (gameServiceOverrides as GameService)
    : createDefaultGameService()

  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    }),
  )
  app.use(express.json())
  app.use(createRequestLogger())

  app.use('/api/health', createHealthRouter())
  app.use('/api/cases', createCasesRouter(gameService))
  app.use(
    '/api/game',
    createRateLimiter({
      windowMs: env.rateLimitWindowMs,
      maxRequests: env.rateLimitMaxRequests,
    }),
  )
  app.use('/api/game', createGameRouter(gameService))
  app.use(errorHandler)

  return app
}

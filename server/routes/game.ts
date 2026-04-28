import { Router } from 'express'
import { HttpError } from '../errors/http-error'
import type { GameAction, GameService } from '../types'

const allowedGameActions = new Set<GameAction>([
  'question',
  'guess',
  'inference',
  'hint_request',
])

function requireNonEmptyString(value: unknown, fieldName: string) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new HttpError(400, 'BAD_REQUEST', `${fieldName} 为必填项。`)
  }

  return value.trim()
}

function parseGameAction(value: unknown) {
  if (typeof value !== 'string' || !allowedGameActions.has(value as GameAction)) {
    throw new HttpError(400, 'BAD_REQUEST', 'type 仅支持 question、guess、inference、hint_request。')
  }

  return value as GameAction
}

export function createGameRouter(gameService: GameService) {
  const router = Router()

  router.post('/start', async (request, response, next) => {
    try {
      const caseId = requireNonEmptyString(request.body.caseId, 'caseId')

      response.json({
        success: true,
        data: await gameService.startGame(caseId),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/session/:sessionId', async (request, response, next) => {
    try {
      const sessionId = requireNonEmptyString(request.params.sessionId, 'sessionId')

      response.json({
        success: true,
        data: await gameService.getSession(sessionId),
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/message', async (request, response, next) => {
    try {
      const sessionId = requireNonEmptyString(request.body.sessionId, 'sessionId')
      const type = parseGameAction(request.body.type)
      const message =
        type === 'hint_request'
          ? ''
          : requireNonEmptyString(request.body.message, 'message')

      response.json({
        success: true,
        data: await gameService.sendMessage(sessionId, message, type),
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/reveal', async (request, response, next) => {
    try {
      const sessionId = requireNonEmptyString(request.body.sessionId, 'sessionId')

      response.json({
        success: true,
        data: await gameService.revealGame(sessionId),
      })
    } catch (error) {
      next(error)
    }
  })

  router.post('/review', async (request, response, next) => {
    try {
      const sessionId = requireNonEmptyString(request.body.sessionId, 'sessionId')

      response.json({
        success: true,
        data: await gameService.reviewGame(sessionId),
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}

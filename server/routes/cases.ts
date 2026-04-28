import { Router } from 'express'
import { HttpError } from '../errors/http-error'
import type { GameService } from '../types'

export function createCasesRouter(gameService: GameService) {
  const router = Router()

  router.get('/', async (_request, response, next) => {
    try {
      response.json({
        success: true,
        data: await gameService.listCases(),
      })
    } catch (error) {
      next(error)
    }
  })

  router.get('/:caseId', async (request, response, next) => {
    try {
      const caseId = request.params.caseId?.trim()

      if (!caseId) {
        next(new HttpError(400, 'BAD_REQUEST', 'caseId 为必填项。'))
        return
      }

      const story = await gameService.getCaseById(caseId)

      if (!story) {
        next(new HttpError(404, 'CASE_NOT_FOUND', '题目不存在或已下线。'))
        return
      }

      response.json({
        success: true,
        data: story,
      })
    } catch (error) {
      next(error)
    }
  })

  return router
}

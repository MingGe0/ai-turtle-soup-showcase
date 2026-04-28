// @vitest-environment node
import express from 'express'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { errorHandler } from '../middleware/error-handler'
import { createCasesRouter } from './cases'
import type { GameService } from '../types'

function createCasesApp(gameService: Pick<GameService, 'listCases' | 'getCaseById'>) {
  const app = express()

  app.use('/api/cases', createCasesRouter(gameService as GameService))
  app.use(errorHandler)

  return app
}

describe('cases router', () => {
  it('returns the public case list from GET /api/cases', async () => {
    const app = createCasesApp({
      listCases: vi.fn().mockResolvedValue([
        {
          caseId: 'case-1',
          title: '测试题',
          difficulty: 'easy',
          tags: ['日常悬疑'],
          estimatedMinutes: 5,
          tone: '温暖悬疑',
          surface: '有人连续七天往信箱里塞信。',
        },
      ]),
      getCaseById: vi.fn(),
    })

    const response = await request(app).get('/api/cases')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      success: true,
      data: [
        {
          caseId: 'case-1',
          title: '测试题',
          difficulty: 'easy',
          tags: ['日常悬疑'],
          estimatedMinutes: 5,
          tone: '温暖悬疑',
          surface: '有人连续七天往信箱里塞信。',
        },
      ],
    })
  })

  it('returns a single public case from GET /api/cases/:caseId', async () => {
    const getCaseById = vi.fn().mockResolvedValue({
      caseId: 'case-1',
      title: '测试题',
      difficulty: 'easy',
      tags: ['日常悬疑'],
      estimatedMinutes: 5,
      tone: '温暖悬疑',
      surface: '有人连续七天往信箱里塞信。',
    })
    const app = createCasesApp({
      listCases: vi.fn(),
      getCaseById,
    })

    const response = await request(app).get('/api/cases/case-1')

    expect(getCaseById).toHaveBeenCalledWith('case-1')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      success: true,
      data: {
        caseId: 'case-1',
        title: '测试题',
        difficulty: 'easy',
        tags: ['日常悬疑'],
        estimatedMinutes: 5,
        tone: '温暖悬疑',
        surface: '有人连续七天往信箱里塞信。',
      },
    })
  })

  it('returns CASE_NOT_FOUND when GET /api/cases/:caseId misses', async () => {
    const app = createCasesApp({
      listCases: vi.fn(),
      getCaseById: vi.fn().mockResolvedValue(null),
    })

    const response = await request(app).get('/api/cases/missing')

    expect(response.status).toBe(404)
    expect(response.body).toEqual({
      success: false,
      errorCode: 'CASE_NOT_FOUND',
      message: '题目不存在或已下线。',
    })
  })
})

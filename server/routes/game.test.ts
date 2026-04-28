// @vitest-environment node
import express from 'express'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { errorHandler } from '../middleware/error-handler'
import { createGameRouter } from './game'
import type { GameService } from '../types'

function createGameApp(gameService: GameService) {
  const app = express()

  app.use(express.json())
  app.use('/api/game', createGameRouter(gameService))
  app.use(errorHandler)

  return app
}

function createGameServiceStub(overrides: Partial<GameService> = {}): GameService {
  return {
    listCases: vi.fn(),
    getCaseById: vi.fn(),
    startGame: vi.fn(),
    getSession: vi.fn(),
    sendMessage: vi.fn(),
    revealGame: vi.fn(),
    reviewGame: vi.fn(),
    ...overrides,
  } as GameService
}

describe('game router', () => {
  it('returns a session snapshot from GET /api/game/session/:sessionId', async () => {
    const getSession = vi.fn().mockResolvedValue({
      sessionId: 'session-1',
      caseId: 'case-1',
      title: '测试题',
      difficulty: 'easy',
      surface: '有人连续七天往信箱里塞信。',
      totalHintLevels: 3,
      hintLevel: 1,
      unlockedHints: ['和熟人有关'],
      messages: [],
      gameStatus: 'playing',
    })
    const app = createGameApp(createGameServiceStub({ getSession }))

    const response = await request(app).get('/api/game/session/session-1')

    expect(getSession).toHaveBeenCalledWith('session-1')
    expect(response.status).toBe(200)
    expect(response.body.success).toBe(true)
    expect(response.body.data.sessionId).toBe('session-1')
  })

  it('forwards hint_request with an empty message payload', async () => {
    const sendMessage = vi.fn().mockResolvedValue({
      reply: '这里是一条提示。',
      replyType: 'hint',
      hintLevel: 1,
      gameStatus: 'playing',
      progress: 'advance',
      unlockedHints: ['和熟人有关'],
      messages: [],
    })
    const app = createGameApp(createGameServiceStub({ sendMessage }))

    const response = await request(app)
      .post('/api/game/message')
      .send({ sessionId: 'session-1', type: 'hint_request' })

    expect(sendMessage).toHaveBeenCalledWith('session-1', '', 'hint_request')
    expect(response.status).toBe(200)
    expect(response.body.success).toBe(true)
  })

  it('accepts inference as a valid message type', async () => {
    const sendMessage = vi.fn().mockResolvedValue({
      reply: '是，这是关键线索。',
      replyType: 'answer',
      hintLevel: 1,
      gameStatus: 'playing',
      progress: 'advance',
      unlockedHints: ['这张传单本来就是他故意留下的标记。'],
      messages: [],
    })
    const app = createGameApp(createGameServiceStub({ sendMessage }))

    const response = await request(app)
      .post('/api/game/message')
      .send({ sessionId: 'session-1', type: 'inference', message: '传单是老人留下的标记' })

    expect(sendMessage).toHaveBeenCalledWith('session-1', '传单是老人留下的标记', 'inference')
    expect(response.status).toBe(200)
    expect(response.body.success).toBe(true)
  })

  it('returns BAD_REQUEST when question message is missing', async () => {
    const app = createGameApp(createGameServiceStub())

    const response = await request(app)
      .post('/api/game/message')
      .send({ sessionId: 'session-1', type: 'question' })

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      success: false,
      errorCode: 'BAD_REQUEST',
      message: 'message 为必填项。',
    })
  })

  it('returns reveal payload from POST /api/game/reveal', async () => {
    const revealGame = vi.fn().mockResolvedValue({
      solution: '室友回来把信拿走了。',
      gameStatus: 'revealed',
    })
    const app = createGameApp(createGameServiceStub({ revealGame }))

    const response = await request(app)
      .post('/api/game/reveal')
      .send({ sessionId: 'session-1' })

    expect(revealGame).toHaveBeenCalledWith('session-1')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      success: true,
      data: {
        solution: '室友回来把信拿走了。',
        gameStatus: 'revealed',
      },
    })
  })
})

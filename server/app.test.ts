// @vitest-environment node
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app'

describe('server app routes', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns a healthy status from /api/health', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    const response = await request(app).get('/api/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
      },
    })
  })

  it('adds x-request-id and writes a minimal request log', async () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    try {
      const response = await request(app).get('/api/health')

      expect(response.status).toBe(200)
      expect(response.headers['x-request-id']).toMatch(/\S+/)
      expect(infoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          requestId: response.headers['x-request-id'],
          method: 'GET',
          path: '/api/health',
          statusCode: 200,
          durationMs: expect.any(Number),
        }),
      )
    } finally {
      infoSpy.mockRestore()
    }
  })

  it('returns only public case fields from /api/cases', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([
        {
          caseId: 'case-1',
          title: '测试题',
          difficulty: 'easy',
          tags: ['日常悬疑'],
          estimatedMinutes: 5,
          tone: '温和悬疑',
          surface: '这里只返回汤面。',
        },
      ]),
      getCaseById: vi.fn(),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    const response = await request(app).get('/api/cases')

    expect(response.status).toBe(200)
    expect(response.body.success).toBe(true)
    expect(response.body.data).toEqual([
      {
        caseId: 'case-1',
        title: '测试题',
        difficulty: 'easy',
        tags: ['日常悬疑'],
        estimatedMinutes: 5,
        tone: '温和悬疑',
        surface: '这里只返回汤面。',
      },
    ])
    expect(response.body.data[0]).not.toHaveProperty('solution')
    expect(response.body.data[0]).not.toHaveProperty('facts')
    expect(response.body.data[0]).not.toHaveProperty('hintLevels')
  })

  it('starts a game session from /api/game/start', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn().mockResolvedValue({
        sessionId: 'session-1',
        caseId: 'case-1',
        title: '测试题',
        surface: '这是汤面',
        difficulty: 'easy',
        totalHintLevels: 3,
        hintLevel: 0,
        unlockedHints: [],
        messages: [],
        gameStatus: 'playing',
      }),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    const response = await request(app).post('/api/game/start').send({ caseId: 'case-1' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      success: true,
      data: {
        sessionId: 'session-1',
        caseId: 'case-1',
        title: '测试题',
        surface: '这是汤面',
        difficulty: 'easy',
        totalHintLevels: 3,
        hintLevel: 0,
        unlockedHints: [],
        messages: [],
        gameStatus: 'playing',
      },
    })
  })

  it('sends a game message through /api/game/message', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn().mockResolvedValue({
        reply: '是，这和熟人有关。',
        replyType: 'answer',
        hintLevel: 1,
        gameStatus: 'playing',
        progress: 'advance',
        unlockedHints: ['这和某个熟人有关。'],
        messages: [
          {
            id: 'assistant-1',
            role: 'assistant',
            content: '是，这和熟人有关。',
            type: 'answer',
            timestamp: 1,
          },
        ],
      }),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    const response = await request(app)
      .post('/api/game/message')
      .send({ sessionId: 'session-1', message: '和熟人有关吗？', type: 'question' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      success: true,
      data: {
        reply: '是，这和熟人有关。',
        replyType: 'answer',
        hintLevel: 1,
        gameStatus: 'playing',
        progress: 'advance',
        unlockedHints: ['这和某个熟人有关。'],
        messages: [
          {
            id: 'assistant-1',
            role: 'assistant',
            content: '是，这和熟人有关。',
            type: 'answer',
            timestamp: 1,
          },
        ],
      },
    })
  })

  it('returns a review payload from /api/game/review', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn().mockResolvedValue({
        summary: '你已经围绕关键矛盾完成了复盘。',
        keyPoints: ['第一条', '第二条'],
        nextSuggestion: '继续挑战下一题。',
      }),
    })

    const response = await request(app).post('/api/game/review').send({ sessionId: 'session-1' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      success: true,
      data: {
        summary: '你已经围绕关键矛盾完成了复盘。',
        keyPoints: ['第一条', '第二条'],
        nextSuggestion: '继续挑战下一题。',
      },
    })
  })

  it('returns a unified not found error from /api/cases/:caseId', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn().mockResolvedValue(null),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    const response = await request(app).get('/api/cases/missing-case')

    expect(response.status).toBe(404)
    expect(response.body).toEqual({
      success: false,
      errorCode: 'CASE_NOT_FOUND',
      message: '题目不存在或已下线。',
    })
  })

  it('returns a unified bad request error when /api/game/start is missing caseId', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    const response = await request(app).post('/api/game/start').send({})

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      success: false,
      errorCode: 'BAD_REQUEST',
      message: 'caseId 为必填项。',
    })
  })

  it('returns a unified bad request error when /api/game/message has an invalid type', async () => {
    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn(),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    const response = await request(app)
      .post('/api/game/message')
      .send({ sessionId: 'session-1', message: 'hello', type: 'invalid' })

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      success: false,
      errorCode: 'BAD_REQUEST',
      message: 'type 仅支持 question、guess、inference、hint_request。',
    })
  })
  it('returns a unified 429 error when /api/game is requested too frequently', async () => {
    vi.stubEnv('RATE_LIMIT_WINDOW_MS', '1000')
    vi.stubEnv('RATE_LIMIT_MAX_REQUESTS', '2')

    const app = createApp({
      listCases: vi.fn().mockResolvedValue([]),
      getCaseById: vi.fn(),
      startGame: vi.fn().mockResolvedValue({
        sessionId: 'session-1',
        caseId: 'case-1',
        title: '娴嬭瘯棰?',
        surface: '杩欐槸姹ら潰',
        difficulty: 'easy',
        totalHintLevels: 3,
        hintLevel: 0,
        unlockedHints: [],
        messages: [],
        gameStatus: 'playing',
      }),
      getSession: vi.fn(),
      sendMessage: vi.fn(),
      revealGame: vi.fn(),
      reviewGame: vi.fn(),
    })

    await request(app).post('/api/game/start').send({ caseId: 'case-1' })
    await request(app).post('/api/game/start').send({ caseId: 'case-1' })
    const response = await request(app).post('/api/game/start').send({ caseId: 'case-1' })

    expect(response.status).toBe(429)
    expect(response.body).toEqual({
      success: false,
      errorCode: 'RATE_LIMITED',
      message: '请求过于频繁，请稍后再试。',
    })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  fetchCases,
  fetchGameSession,
  requestResultReview,
  revealGame,
  sendGameMessage,
  startGame,
} from './api'

function createJsonResponse(data: unknown): Response {
  return {
    ok: true,
    json: async () => data,
  } as Response
}

describe('services/api', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    vi.stubEnv('VITE_API_URL', 'http://localhost:3001')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('loads public cases from the backend only', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: [
          {
            caseId: 'case-1',
            title: '测试题',
            difficulty: 'easy',
            tags: ['日常悬疑'],
            estimatedMinutes: 5,
            tone: '温和悬疑',
            surface: '这里只返回汤面。',
          },
        ],
      }),
    )

    const result = await fetchCases()

    expect(fetch).toHaveBeenCalledWith('http://localhost:3001/api/cases', undefined)
    expect(result[0]).not.toHaveProperty('solution')
    expect(result[0].title).toBe('测试题')
  })

  it('starts a game through the backend session endpoint', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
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
      }),
    )

    const result = await startGame('case-1')

    expect(fetch).toHaveBeenCalledWith('http://localhost:3001/api/game/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseId: 'case-1' }),
    })
    expect(result.sessionId).toBe('session-1')
  })

  it('sends messages to the backend message endpoint', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          reply: '是，这和熟人有关。',
          replyType: 'answer',
          hintLevel: 1,
          gameStatus: 'playing',
          progress: 'advance',
          unlockedHints: ['这和某个熟人有关。'],
          messages: [],
        },
      }),
    )

    const result = await sendGameMessage('session-1', '和熟人有关吗？', 'question')

    expect(fetch).toHaveBeenCalledWith('http://localhost:3001/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-1',
        message: '和熟人有关吗？',
        type: 'question',
      }),
    })
    expect(result.progress).toBe('advance')
  })

  it('loads an existing session from the backend', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-1',
          caseId: 'case-1',
          title: '测试题',
          surface: '这是汤面',
          difficulty: 'easy',
          totalHintLevels: 3,
          hintLevel: 1,
          unlockedHints: ['第一条'],
          messages: [],
          gameStatus: 'playing',
        },
      }),
    )

    const result = await fetchGameSession('session-1')

    expect(fetch).toHaveBeenCalledWith('http://localhost:3001/api/game/session/session-1', undefined)
    expect(result.hintLevel).toBe(1)
  })

  it('reveals a game through the backend', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          solution: '这是完整答案。',
          gameStatus: 'revealed',
        },
      }),
    )

    const result = await revealGame('session-1')

    expect(fetch).toHaveBeenCalledWith('http://localhost:3001/api/game/reveal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'session-1' }),
    })
    expect(result.solution).toBe('这是完整答案。')
  })

  it('requests the result review from the backend', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          summary: '这里是摘要。',
          keyPoints: ['第一点', '第二点'],
          nextSuggestion: '继续挑战下一题。',
        },
      }),
    )

    const result = await requestResultReview('session-1')

    expect(fetch).toHaveBeenCalledWith('http://localhost:3001/api/game/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'session-1' }),
    })
    expect(result.keyPoints).toEqual(['第一点', '第二点'])
  })
})

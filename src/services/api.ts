import type {
  GameAction,
  GameMessageResult,
  GameSessionSnapshot,
  PublicCaseCard,
  ResultReview,
  RevealResult,
} from '../types/game'

type ApiSuccessResponse<T> = {
  success: true
  data: T
}

type ApiErrorResponse = {
  success: false
  errorCode?: string
  message: string
}

function getApiBase() {
  return import.meta.env.VITE_API_URL?.trim() || ''
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBase()}${path}`, init)
  const payload = (await response.json()) as ApiSuccessResponse<T> | ApiErrorResponse

  if (!response.ok || !payload.success) {
    throw new Error(
      'message' in payload && typeof payload.message === 'string'
        ? payload.message
        : '服务暂时不可用，请稍后再试。',
    )
  }

  return payload.data
}

export async function fetchCases() {
  return requestJson<PublicCaseCard[]>('/api/cases')
}

export async function startGame(caseId: string) {
  return requestJson<GameSessionSnapshot>('/api/game/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ caseId }),
  })
}

export async function fetchGameSession(sessionId: string) {
  return requestJson<GameSessionSnapshot>(`/api/game/session/${sessionId}`)
}

export async function sendGameMessage(
  sessionId: string,
  message: string,
  type: GameAction,
) {
  return requestJson<GameMessageResult>('/api/game/message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, message, type }),
  })
}

export async function revealGame(sessionId: string) {
  return requestJson<RevealResult>('/api/game/reveal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  })
}

export async function requestResultReview(sessionId: string) {
  return requestJson<ResultReview>('/api/game/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId }),
  })
}

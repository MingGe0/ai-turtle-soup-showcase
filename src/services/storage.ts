import type { ChatMessage, GameStatus, InputMode } from '../types/game'

const ACTIVE_GAME_KEY = 'ai-turtle-soup:active-game'
const RESULT_SESSION_KEY = 'ai-turtle-soup:result-session'
const GUIDE_COMPLETED_KEY = 'ai-turtle-soup:guide-completed'

export type PersistedGameState = {
  caseId: string
  sessionId: string | null
  chatMessages: ChatMessage[]
  hintLevel: number
  stallCount: number
  gameStatus: GameStatus
  inputMode: InputMode
  totalHintLevels?: number
  unlockedHints?: string[]
  solution?: string
}

export type PersistedResultSession = PersistedGameState

function canUseStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined'
}

export function saveActiveGame(gameState: PersistedGameState) {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.setItem(ACTIVE_GAME_KEY, JSON.stringify(gameState))
}

export function loadActiveGame(caseId?: string): PersistedGameState | null {
  if (!canUseStorage()) {
    return null
  }

  const rawValue = window.localStorage.getItem(ACTIVE_GAME_KEY)

  if (!rawValue) {
    return null
  }

  try {
    const parsedValue = JSON.parse(rawValue) as Partial<PersistedGameState> & {
      caseId: string
      sessionId: string | null
      chatMessages: ChatMessage[]
      hintLevel: number
      gameStatus: GameStatus
      inputMode: InputMode
    }

    if (caseId && parsedValue.caseId !== caseId) {
      return null
    }

    return {
      caseId: parsedValue.caseId,
      sessionId: parsedValue.sessionId,
      chatMessages: parsedValue.chatMessages,
      hintLevel: parsedValue.hintLevel,
      stallCount: parsedValue.stallCount ?? 0,
      gameStatus: parsedValue.gameStatus,
      inputMode: parsedValue.inputMode,
      totalHintLevels: parsedValue.totalHintLevels,
      unlockedHints: parsedValue.unlockedHints ?? [],
      solution: parsedValue.solution,
    }
  } catch {
    return null
  }
}

export function clearActiveGame() {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.removeItem(ACTIVE_GAME_KEY)
}

export function saveResultSession(gameState: PersistedResultSession) {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.setItem(RESULT_SESSION_KEY, JSON.stringify(gameState))
}

export function loadResultSession(caseId?: string): PersistedResultSession | null {
  if (!canUseStorage()) {
    return null
  }

  const rawValue = window.localStorage.getItem(RESULT_SESSION_KEY)

  if (!rawValue) {
    return null
  }

  try {
    const parsedValue = JSON.parse(rawValue) as Partial<PersistedResultSession> & {
      caseId: string
      sessionId: string | null
      chatMessages: ChatMessage[]
      hintLevel: number
      gameStatus: GameStatus
      inputMode: InputMode
    }

    if (caseId && parsedValue.caseId !== caseId) {
      return null
    }

    return {
      caseId: parsedValue.caseId,
      sessionId: parsedValue.sessionId,
      chatMessages: parsedValue.chatMessages,
      hintLevel: parsedValue.hintLevel,
      stallCount: parsedValue.stallCount ?? 0,
      gameStatus: parsedValue.gameStatus,
      inputMode: parsedValue.inputMode,
      totalHintLevels: parsedValue.totalHintLevels,
      unlockedHints: parsedValue.unlockedHints ?? [],
      solution: parsedValue.solution,
    }
  } catch {
    return null
  }
}

export function clearResultSession() {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.removeItem(RESULT_SESSION_KEY)
}

export function setGuideCompleted(completed: boolean) {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.setItem(GUIDE_COMPLETED_KEY, JSON.stringify(completed))
}

export function getGuideCompleted() {
  if (!canUseStorage()) {
    return false
  }

  return window.localStorage.getItem(GUIDE_COMPLETED_KEY) === 'true'
}

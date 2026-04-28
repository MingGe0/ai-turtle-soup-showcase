import { getPublicCaseById, getRuntimeCaseById, listPublicCases } from '../data/cases'
import type { SessionRepository } from '../repositories/session-repository'
import { GameOrchestrator } from './game-orchestrator'
import type {
  ChatMessage,
  GameAction,
  GameService,
  GameSessionRecord,
  GameSessionSnapshot,
} from '../types'

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function toSnapshot(session: GameSessionRecord): GameSessionSnapshot {
  return {
    sessionId: session.sessionId,
    caseId: session.caseId,
    title: session.title,
    difficulty: session.difficulty,
    surface: session.surface,
    totalHintLevels: session.totalHintLevels,
    hintLevel: session.hintLevel,
    unlockedHints: session.unlockedHints,
    messages: session.messages,
    gameStatus: session.gameStatus,
    solution: session.gameStatus === 'playing' ? undefined : session.caseData.solution,
  }
}

export class MemoryGameService implements GameService {
  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly orchestrator: GameOrchestrator,
  ) {}

  async listCases() {
    return listPublicCases()
  }

  async getCaseById(caseId: string) {
    return getPublicCaseById(caseId)
  }

  async startGame(caseId: string) {
    const story = getRuntimeCaseById(caseId)

    if (!story) {
      throw new Error('题目不存在或已下线。')
    }

    const session: GameSessionRecord = {
      sessionId: createId('session'),
      caseId: story.caseId,
      title: story.title,
      difficulty: story.difficulty,
      surface: story.surface,
      totalHintLevels: story.hintLevels.length,
      hintLevel: 0,
      unlockedHints: [],
      messages: [],
      gameStatus: 'playing',
      caseData: story,
      stallCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    this.sessionRepository.save(session)

    return toSnapshot(session)
  }

  async getSession(sessionId: string) {
    const session = this.sessionRepository.get(sessionId)

    if (!session) {
      throw new Error('当前对局已失效，请重新开始。')
    }

    return toSnapshot(session)
  }

  async sendMessage(sessionId: string, message: string, type: GameAction) {
    const session = this.sessionRepository.get(sessionId)

    if (!session) {
      throw new Error('当前对局已失效，请重新开始。')
    }

    const userContent = type === 'hint_request' ? '给我一个提示' : message.trim()
    const userMessage: ChatMessage = {
      id: createId('user'),
      role: 'user',
      content: userContent,
      type,
      timestamp: Date.now(),
    }

    const result = await this.orchestrator.runAction({
      action: type,
      content: userContent,
      hintLevel: session.hintLevel,
      messages: [...session.messages, userMessage],
      story: session.caseData,
    })

    const assistantMessage: ChatMessage = {
      id: createId('assistant'),
      role: 'assistant',
      content: result.reply,
      type: result.replyType,
      timestamp: Date.now(),
    }

    const nextMessages = [...session.messages, userMessage, assistantMessage]
    const nextSession: GameSessionRecord = {
      ...session,
      hintLevel: result.hintLevel,
      unlockedHints: result.unlockedHints,
      messages: nextMessages,
      gameStatus: result.gameStatus,
      stallCount: result.progress === 'stall' ? session.stallCount + 1 : 0,
      updatedAt: Date.now(),
    }

    this.sessionRepository.save(nextSession)

    return {
      ...result,
      messages: nextMessages,
    }
  }

  async revealGame(sessionId: string) {
    const session = this.sessionRepository.get(sessionId)

    if (!session) {
      throw new Error('当前对局已失效，请重新开始。')
    }

    const nextSession: GameSessionRecord = {
      ...session,
      gameStatus: 'revealed',
      updatedAt: Date.now(),
    }

    this.sessionRepository.save(nextSession)

    return {
      solution: session.caseData.solution,
      gameStatus: 'revealed' as const,
    }
  }

  async reviewGame(sessionId: string) {
    const session = this.sessionRepository.get(sessionId)

    if (!session) {
      throw new Error('当前对局已失效，请重新开始。')
    }

    return this.orchestrator.buildReview({
      story: session.caseData,
      messages: session.messages,
      hintLevel: session.hintLevel,
      gameStatus: session.gameStatus,
    })
  }
}

// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import {
  FileSessionRepository,
  InMemorySessionRepository,
  SQLiteSessionRepository,
} from './session-repository'
import type { GameSessionRecord } from '../types'

function createSessionRecord(
  overrides: Partial<GameSessionRecord> = {},
): GameSessionRecord {
  return {
    sessionId: 'session-1',
    caseId: 'case-last-letter',
    title: '最后的来信',
    difficulty: 'easy',
    surface: '男人连续七天往信箱里塞信。',
    totalHintLevels: 3,
    hintLevel: 1,
    unlockedHints: ['这和某位熟人有关。'],
    messages: [
      {
        id: 'msg-1',
        role: 'assistant',
        content: '先从一个是非问题开始吧。',
        type: 'guide',
        timestamp: 1,
      },
    ],
    gameStatus: 'playing',
    caseData: {
      caseId: 'case-last-letter',
      title: '最后的来信',
      difficulty: 'easy',
      tags: ['日常悬疑'],
      estimatedMinutes: 5,
      tone: '温暖悬疑',
      surface: '男人连续七天往信箱里塞信。',
      solution: '室友回来把信取走了。',
      facts: ['男人在确认室友是否平安。'],
      allowedAnswers: ['室友回来过'],
      hintLevels: ['这和某位熟人有关。', '信件是写给熟人的。', '信箱空了说明有人回来过。'],
    },
    stallCount: 0,
    createdAt: 100,
    updatedAt: 100,
    ...overrides,
  }
}

describe('session repositories', () => {
  it('keeps sessions in memory for the current process', () => {
    const repository = new InMemorySessionRepository()
    const session = createSessionRecord()

    repository.save(session)

    expect(repository.get(session.sessionId)).toEqual(session)
  })

  it('restores saved sessions when a file repository is re-created', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'ai-turtle-soup-session-store-'))
    const storePath = join(tempDir, 'sessions.json')

    try {
      const session = createSessionRecord()
      const firstRepository = new FileSessionRepository(storePath)

      firstRepository.save(session)

      const secondRepository = new FileSessionRepository(storePath)

      expect(secondRepository.get(session.sessionId)).toEqual(session)
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('restores saved sessions when a sqlite repository is re-created', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'ai-turtle-soup-session-sqlite-'))
    const storePath = join(tempDir, 'sessions.db')
    let firstRepository: SQLiteSessionRepository | undefined
    let secondRepository: SQLiteSessionRepository | undefined

    try {
      const session = createSessionRecord()
      firstRepository = new SQLiteSessionRepository(storePath)

      firstRepository.save(session)

      secondRepository = new SQLiteSessionRepository(storePath)

      expect(secondRepository.get(session.sessionId)).toEqual(session)
    } finally {
      secondRepository?.close()
      firstRepository?.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('cleans up expired sqlite sessions by updatedAt timestamp', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'ai-turtle-soup-session-cleanup-'))
    const storePath = join(tempDir, 'sessions.db')
    let repository: SQLiteSessionRepository | undefined

    try {
      repository = new SQLiteSessionRepository(storePath)
      repository.save(createSessionRecord({ sessionId: 'expired', updatedAt: 10 }))
      repository.save(createSessionRecord({ sessionId: 'active', updatedAt: 200 }))

      const deletedCount = repository.cleanupExpired(100)

      expect(deletedCount).toBe(1)
      expect(repository.get('expired')).toBeNull()
      expect(repository.get('active')).not.toBeNull()
    } finally {
      repository?.close()
      rmSync(tempDir, { recursive: true, force: true })
    }
  })
})

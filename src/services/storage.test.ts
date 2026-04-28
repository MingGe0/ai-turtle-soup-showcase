import { describe, expect, it } from 'vitest'
import {
  clearActiveGame,
  clearResultSession,
  getGuideCompleted,
  loadActiveGame,
  loadResultSession,
  saveActiveGame,
  saveResultSession,
  setGuideCompleted,
} from './storage'

describe('storage', () => {
  it('saves and restores the latest unfinished game', () => {
    saveActiveGame({
      caseId: 'case-last-letter',
      sessionId: 'session-1',
      chatMessages: [],
      hintLevel: 2,
      stallCount: 3,
      gameStatus: 'playing',
      inputMode: 'guess',
      totalHintLevels: 3,
      unlockedHints: ['第一条线索'],
    })

    expect(loadActiveGame('case-last-letter')).toMatchObject({
      caseId: 'case-last-letter',
      hintLevel: 2,
      stallCount: 3,
      gameStatus: 'playing',
      inputMode: 'guess',
      totalHintLevels: 3,
      unlockedHints: ['第一条线索'],
    })
  })

  it('clears the active game and stores the guide flag', () => {
    setGuideCompleted(true)
    expect(getGuideCompleted()).toBe(true)

    saveActiveGame({
      caseId: 'case-last-letter',
      sessionId: 'session-2',
      chatMessages: [],
      hintLevel: 0,
      stallCount: 0,
      gameStatus: 'playing',
      inputMode: 'question',
    })

    clearActiveGame()
    expect(loadActiveGame('case-last-letter')).toBeNull()
  })

  it('stores and clears the latest result session', () => {
    saveResultSession({
      caseId: 'case-hiccup-gun',
      sessionId: 'session-3',
      chatMessages: [],
      hintLevel: 3,
      stallCount: 1,
      gameStatus: 'revealed',
      inputMode: 'question',
      totalHintLevels: 3,
      unlockedHints: ['关键线索一', '关键线索二'],
      solution: '完整汤底',
    })

    expect(loadResultSession('case-hiccup-gun')).toMatchObject({
      caseId: 'case-hiccup-gun',
      hintLevel: 3,
      gameStatus: 'revealed',
      totalHintLevels: 3,
      unlockedHints: ['关键线索一', '关键线索二'],
      solution: '完整汤底',
    })

    clearResultSession()
    expect(loadResultSession('case-hiccup-gun')).toBeNull()
  })
})

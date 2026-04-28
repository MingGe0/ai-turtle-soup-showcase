// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  clampHintLevel,
  normalizeGuessResult,
  normalizeProgress,
  normalizeQuestionReply,
  refineQuestionMessage,
  normalizeReviewPayload,
  normalizeVerdict,
  parseJsonContent,
} from './response-normalizer'
import type { CaseRuntimeCard } from '../types'

function createStory(): CaseRuntimeCard {
  return {
    caseId: 'case-1',
    title: '测试题',
    difficulty: 'easy',
    tags: ['日常悬疑'],
    estimatedMinutes: 5,
    tone: '温暖悬疑',
    surface: '有人连续七天往信箱里塞信。',
    solution: '室友回来把信拿走了。',
    facts: ['信是写给熟人的', '对方其实平安无事'],
    allowedAnswers: ['室友回来了', '朋友回来取信'],
    hintLevels: ['和熟人有关', '信是写给熟人的', '信箱空了说明有人回来过'],
  }
}

describe('response normalizer', () => {
  it('clamps hint level into the story range', () => {
    const story = createStory()

    expect(clampHintLevel(-1, story)).toBe(0)
    expect(clampHintLevel(2, story)).toBe(2)
    expect(clampHintLevel(99, story)).toBe(3)
  })

  it('falls back to safe progress and result values', () => {
    expect(normalizeProgress('advance', 'stall')).toBe('advance')
    expect(normalizeProgress('unexpected', 'stall')).toBe('stall')
    expect(normalizeVerdict('yes')).toBe('yes')
    expect(normalizeVerdict('unknown')).toBe('irrelevant')
    expect(normalizeGuessResult('close')).toBe('close')
    expect(normalizeGuessResult('unexpected')).toBe('wrong')
  })

  it('parses fenced json content and ignores invalid payloads', () => {
    expect(parseJsonContent('```json\n{"reply":"ok"}\n```')).toEqual({
      reply: 'ok',
    })
    expect(parseJsonContent('not-json')).toBeNull()
  })

  it('removes leading punctuation before prefixing the verdict label', () => {
    expect(normalizeQuestionReply('no', '，不是逃犯。')).toBe('否，不是逃犯。')
  })

  it('collapses awkward filler punctuation after the verdict label', () => {
    expect(refineQuestionMessage('是，的，少掉的那个“乘客”并不是真正的人。')).toBe(
      '是，少掉的那个“乘客”并不是真正的人。',
    )
    expect(refineQuestionMessage('是，，的，少掉的那个“乘客”并不是真正的人。')).toBe(
      '是，少掉的那个“乘客”并不是真正的人。',
    )
  })

  it('normalizes review payloads by trimming and filtering empty points', () => {
    expect(
      normalizeReviewPayload({
        summary: '  一段总结  ',
        keyPoints: ['  第一条  ', '', '第二条', '   ', '第三条', '第四条', '第五条'],
        nextSuggestion: '  去下一题  ',
      }),
    ).toEqual({
      summary: '一段总结',
      keyPoints: ['  第一条  ', '第二条', '第三条', '第四条'],
      nextSuggestion: '去下一题',
    })
  })

  it('throws when review payload shape is invalid', () => {
    expect(() =>
      normalizeReviewPayload({
        summary: 'ok',
        keyPoints: [],
        nextSuggestion: 'go',
      }),
    ).toThrow()
  })
})

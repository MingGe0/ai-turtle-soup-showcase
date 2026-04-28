import { describe, expect, it } from 'vitest'
import { GUIDE_CASE_ID, getPublicCaseById, getRuntimeCaseById, listPublicCases } from './cases'

describe('case library data', () => {
  it('keeps the guide case out of the formal public case list', () => {
    const publicCases = listPublicCases()

    expect(publicCases.find((story) => story.caseId === GUIDE_CASE_ID)).toBeUndefined()
    expect(getPublicCaseById(GUIDE_CASE_ID)).toBeNull()
  })

  it('exposes three formal cases for each difficulty bucket', () => {
    const publicCases = listPublicCases()
    const counts = publicCases.reduce<Record<string, number>>((result, story) => {
      result[story.difficulty] = (result[story.difficulty] ?? 0) + 1
      return result
    }, {})

    expect(counts.easy).toBe(3)
    expect(counts.medium).toBe(3)
    expect(counts.hard).toBe(3)
  })

  it('uses neutral classification tags for all formal cases', () => {
    const tagMap = Object.fromEntries(
      listPublicCases().map((story) => [story.title, story.tags]),
    )

    expect(tagMap).toEqual({
      '碎掉的杯子': ['家庭场景', '人物情感'],
      '两副碗筷': ['家庭场景', '人物关系'],
      '十楼之后的楼梯': ['住宅场景', '日常悬疑'],
      '没有脚印的雪人': ['户外场景', '异常发现'],
      '洗衣机上的猫': ['居家场景', '深夜见闻'],
      '钢琴上的求救': ['室内场景', '深夜见闻'],
      '自己的葬礼': ['公共场景', '日常悬疑'],
      '渔夫的最后一网': ['海上场景', '人物关系'],
      '普通的明信片': ['通信场景', '日常悬疑'],
    })
  })

  it('keeps visible narrative strings properly punctuated', () => {
    const allCases = [GUIDE_CASE_ID, ...listPublicCases().map((story) => story.caseId)]
      .map((caseId) => getRuntimeCaseById(caseId))
      .filter((story): story is NonNullable<ReturnType<typeof getRuntimeCaseById>> => story !== null)

    const visibleSentences: string[] = []

    for (const story of allCases) {
      visibleSentences.push(story.solution, ...story.facts, ...story.hintLevels)

      for (const rule of story.judgmentRules ?? []) {
        visibleSentences.push(rule.reply)
      }
    }

    for (const sentence of visibleSentences) {
      expect(sentence).toMatch(/[。！？]$/)
    }
  })
})

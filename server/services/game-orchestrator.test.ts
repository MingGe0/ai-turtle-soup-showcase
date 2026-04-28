// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { GameOrchestrator } from './game-orchestrator'
import type { AiProvider } from './ai-provider'
import type { CaseRuntimeCard, ChatMessage } from '../types'

function createStory(): CaseRuntimeCard {
  return {
    caseId: 'case-1',
    title: '测试题',
    difficulty: 'easy',
    tags: ['日常悬疑'],
    estimatedMinutes: 5,
    tone: '温和轻悬疑',
    surface: '有人连续七天往旧信箱里塞信。',
    solution: '失联的室友回来把信取走了。',
    facts: ['这和熟人有关。', '对方其实平安无事。'],
    allowedAnswers: ['室友回来拿走了信', '男人是在等室友回来'],
    hintLevels: ['这和熟人有关。', '信是写给熟人的。', '信箱空了说明对方回来过。'],
  }
}

function createMessages(): ChatMessage[] {
  return [
    {
      id: 'assistant-1',
      role: 'assistant',
      content: '先从一个是非问题开始吧。',
      type: 'guide',
      timestamp: 1,
    },
  ]
}

function createAiProvider(response: string): AiProvider {
  return {
    complete: vi.fn().mockResolvedValue(response),
  }
}

function createConceptStory(): CaseRuntimeCard {
  return {
    caseId: 'case-hiccup-gun',
    title: '酒吧里的枪声',
    difficulty: 'easy',
    tags: ['经典', '反直觉'],
    estimatedMinutes: 6,
    tone: '轻悬疑',
    surface:
      '一个男人走进酒吧，要了一杯水。酒保却突然拿枪指着他。男人说了声“谢谢”，转身就走。为什么？',
    solution:
      '男人在打嗝，想靠喝水止住。酒保看出来后，用惊吓的方式帮他止住了打嗝，所以男人道谢后离开。',
    facts: [
      '酒保不是想伤害他。',
      '男人真正需要的不是一杯水本身。',
      '酒保看出了男人的身体状态。',
      '枪只是为了让男人受到惊吓。',
    ],
    allowedAnswers: ['男人在打嗝，酒保想吓停他', '酒保用惊吓帮男人止嗝'],
    hintLevels: [
      '酒保不是想伤害他。',
      '男人要水，是为了缓解一个小毛病。',
      '酒保用“吓一跳”的方式解决了问题。',
    ],
    hintConcepts: [
      ['酒保没有恶意', '酒保不想杀他', '酒保不想伤害他', '酒保是在帮他'],
      ['男人在打嗝', '男人有小毛病', '男人身体不舒服', '要水是为了解决打嗝'],
      ['酒保在吓他', '酒保想让他受惊', '用惊吓止嗝', '靠吓一跳解决问题'],
    ],
  } as CaseRuntimeCard
}

describe('GameOrchestrator', () => {
  it('returns a guide result for non yes-no questions without calling AI', async () => {
    const aiProvider = createAiProvider('{}')
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'question',
      content: '请复述完整过程',
      hintLevel: 1,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.replyType).toBe('guide')
    expect(result.gameStatus).toBe('playing')
    expect(result.progress).toBe('stall')
    expect(result.hintLevel).toBe(1)
    expect(result.unlockedHints).toEqual(['这和熟人有关。'])
    expect(aiProvider.complete).not.toHaveBeenCalled()
  })

  it('returns a local exhausted hint result without calling AI', async () => {
    const aiProvider = createAiProvider('{}')
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'hint_request',
      content: '',
      hintLevel: 3,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.replyType).toBe('hint')
    expect(result.gameStatus).toBe('playing')
    expect(result.progress).toBe('stall')
    expect(result.hintLevel).toBe(3)
    expect(result.unlockedHints).toHaveLength(3)
    expect(aiProvider.complete).not.toHaveBeenCalled()
  })

  it('does not treat a vague meta statement as a solved guess', async () => {
    const aiProvider = createAiProvider(
      '{"result":"solved","reply":"恭喜你，答案正确！","coveredHintLevel":3,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'guess',
      content: '我已经猜出答案了',
      hintLevel: 2,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.replyType).toBe('guide')
    expect(result.gameStatus).toBe('playing')
    expect(result.progress).toBe('stall')
    expect(result.hintLevel).toBe(2)
    expect(result.reply).toBe('如果你已经想到了，请直接说出完整答案或关键推理。')
    expect(aiProvider.complete).not.toHaveBeenCalled()
  })

  it('treats vague inference meta statements as a guide instead of irrelevant inference', async () => {
    const aiProvider = createAiProvider(
      '{"verdict":"irrelevant","guessResult":"wrong","reply":"无关，请具体说出你的推理。","coveredHintLevel":2,"progress":"stall"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'inference',
      content: '我推导出答案了',
      hintLevel: 2,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.replyType).toBe('guide')
    expect(result.gameStatus).toBe('playing')
    expect(result.progress).toBe('stall')
    expect(result.hintLevel).toBe(2)
    expect(result.reply).toBe('如果你已经想到了，请直接说出完整答案或关键推理。')
    expect(aiProvider.complete).not.toHaveBeenCalled()
  })

  it('keeps question replies concise while not auto unlocking new hints', async () => {
    const aiProvider = createAiProvider(
      '```json\n{"verdict":"yes","reply":"和熟人有关。","coveredHintLevel":2,"progress":"advance"}\n```',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'question',
      content: '这和熟人有关吗？',
      hintLevel: 0,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.replyType).toBe('answer')
    expect(result.gameStatus).toBe('playing')
    expect(result.reply).toBe('是，和熟人有关。')
    expect(result.hintLevel).toBe(0)
    expect(result.progress).toBe('advance')
    expect(result.unlockedHints).toEqual([])
  })

  it('does not leak extra facts in yes-no question replies', async () => {
    const aiProvider = createAiProvider(
      '{"verdict":"yes","reply":"是，是借伞的人挂回去的。","coveredHintLevel":1,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'question',
      content: '伞是值夜班的人挂回去的吗？',
      hintLevel: 1,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.reply).toBe('是，是借伞的人挂回去的。')
    expect(result.hintLevel).toBe(1)
    expect(result.unlockedHints).toEqual(['这和熟人有关。'])
  })

  it('deduplicates repeated no prefixes in question replies', async () => {
    const aiProvider = createAiProvider(
      '{"verdict":"no","reply":"否，不，他不是因为口渴才要水。","coveredHintLevel":1,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'question',
      content: '男人口渴吗？',
      hintLevel: 1,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.reply).toBe('否，他不是因为口渴才要水。')
  })

  it('unlocks only the next hint when the question is highly similar to it', async () => {
    const aiProvider = createAiProvider(
      '{"verdict":"yes","reply":"是，这就是你问到的关键点。","coveredHintLevel":2,"hintMatchScore":0.86,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'question',
      content: '信是不是写给熟人的？',
      hintLevel: 1,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.reply).toBe('是，这就是你问到的关键点。')
    expect(result.hintLevel).toBe(2)
    expect(result.unlockedHints).toEqual(['这和熟人有关。', '信是写给熟人的。'])
  })

  it('upgrades a wrong guess to solved when the reply carries a solved signal', async () => {
    const aiProvider = createAiProvider(
      '{"result":"wrong","reply":"你已经猜出答案了。","coveredHintLevel":3,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'guess',
      content: '是不是室友回来了',
      hintLevel: 1,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.replyType).toBe('answer')
    expect(result.gameStatus).toBe('solved')
    expect(result.hintLevel).toBe(3)
    expect(result.progress).toBe('advance')
  })

  it('does not unlock a new hint level for a close guess', async () => {
    const aiProvider = createAiProvider(
      '{"result":"close","reply":"你已经很接近了，再补全关键细节。","coveredHintLevel":2,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'guess',
      content: '说明值夜班的人还活着',
      hintLevel: 1,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.replyType).toBe('answer')
    expect(result.gameStatus).toBe('playing')
    expect(result.hintLevel).toBe(1)
    expect(result.unlockedHints).toEqual(['这和熟人有关。'])
    expect(result.progress).toBe('advance')
  })

  it('does not leak new solution details in wrong-guess replies', async () => {
    const aiProvider = createAiProvider(
      '{"result":"wrong","reply":"这个猜测方向不太对，和电梯按钮无关。","coveredHintLevel":1,"progress":"stall"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'guess',
      content: '她下雨天懒得走楼梯，所以直接坐电梯。',
      hintLevel: 1,
      messages: createMessages(),
      story: createStory(),
    })

    expect(result.gameStatus).toBe('playing')
    expect(result.reply).toBe('这个方向还不太对，继续试试别的角度。')
    expect(result.reply).not.toContain('电梯按钮')
  })

  it('builds a normalized review payload from AI output', async () => {
    const aiProvider = createAiProvider(
      '{"summary":" 一段回顾 ","keyPoints":["第一条","","第二条"],"nextSuggestion":" 去下一题 "}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    await expect(
      orchestrator.buildReview({
        story: createStory(),
        messages: createMessages(),
        hintLevel: 1,
        gameStatus: 'revealed',
      }),
    ).resolves.toEqual({
      summary: '一段回顾',
      keyPoints: ['第一条', '第二条'],
      nextSuggestion: '去下一题',
    })
  })
  it('unlocks the current hint when the question matches its concept without matching the label text', async () => {
    const aiProvider = createAiProvider(
      '{"verdict":"no","reply":"否，酒保没有恶意。","coveredHintLevel":1,"hintMatchScore":0.65,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'question',
      content: '酒保是想杀他吗？',
      hintLevel: 0,
      messages: createMessages(),
      story: createConceptStory(),
    })

    expect(result.reply).toBe('否，酒保没有恶意。')
    expect(result.hintLevel).toBe(1)
    expect(result.unlockedHints).toEqual(['酒保不是想伤害他。'])
  })

  it('does not skip ahead when a question matches a later hint concept first', async () => {
    const aiProvider = createAiProvider(
      '{"verdict":"yes","reply":"是，他确实在打嗝。","coveredHintLevel":2,"hintMatchScore":0.92,"progress":"advance"}',
    )
    const orchestrator = new GameOrchestrator(aiProvider)

    const result = await orchestrator.runAction({
      action: 'question',
      content: '男人是在打嗝吗？',
      hintLevel: 0,
      messages: createMessages(),
      story: createConceptStory(),
    })

    expect(result.reply).toBe('是，他确实在打嗝。')
    expect(result.hintLevel).toBe(0)
    expect(result.unlockedHints).toEqual([])
  })
})

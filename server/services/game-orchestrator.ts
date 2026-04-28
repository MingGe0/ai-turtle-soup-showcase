import {
  buildReviewSystemPrompt,
  buildReviewUserPrompt,
  buildSystemPrompt,
  buildUserPrompt,
} from './prompt-builder'
import {
  clampHintLevel,
  hasSolvedSignal,
  normalizeGuessResult,
  normalizeProgress,
  normalizeQuestionReply,
  normalizeReviewPayload,
  normalizeVerdict,
  parseJsonContent,
  refineQuestionMessage,
  type GuessPayload,
  type HintPayload,
  type InferencePayload,
  type QuestionPayload,
  type ResultReviewPayload,
} from './response-normalizer'
import type { AiProvider } from './ai-provider'
import type {
  CaseRuntimeCard,
  ChatMessage,
  GameAction,
  GameMessageResult,
  GameStatus,
  JudgmentRule,
  ResultReview,
} from '../types'

const QUESTION_HINT_UNLOCK_SCORE = 0.6

function createInvalidQuestionResult(
  hintLevel: number,
  story: CaseRuntimeCard,
): GameMessageResult {
  const nextHintLevel = clampHintLevel(hintLevel, story)

  return {
    reply: '这句话不太像一个是非问题。你可以试试“他是不是……？”这样的问法。',
    replyType: 'guide',
    gameStatus: 'playing',
    hintLevel: nextHintLevel,
    progress: 'stall',
    unlockedHints: story.hintLevels.slice(0, nextHintLevel),
    messages: [],
  }
}

function createHintExhaustedResult(
  hintLevel: number,
  story: CaseRuntimeCard,
): GameMessageResult {
  const nextHintLevel = clampHintLevel(hintLevel, story)

  return {
    reply: '已无线索，可继续提问、直接猜答案，或公布答案。',
    replyType: 'hint',
    gameStatus: 'playing',
    hintLevel: nextHintLevel,
    progress: 'stall',
    unlockedHints: story.hintLevels.slice(0, nextHintLevel),
    messages: [],
  }
}

function isVagueMetaGuess(content: string) {
  const trimmedContent = content.trim().replace(/\s+/gu, '')
  const additionalMetaGuesses = new Set([
    '我推导出答案了',
    '我推出来了',
    '我已经推出来了',
    '我推导出来了',
    '我已经推导出答案了',
  ])

  if (additionalMetaGuesses.has(trimmedContent)) {
    return true
  }

  return /^(?:(?:我|我已经|我好像)?(?:猜出|猜到|知道|想到|懂了)|我明白了|我会了|我知道答案了|我已经猜出答案了|我是不是猜(?:完|对|中)了?)[？?]?$/u.test(
    trimmedContent,
  )
}

function createVagueGuessResult(
  hintLevel: number,
  story: CaseRuntimeCard,
): GameMessageResult {
  const nextHintLevel = clampHintLevel(hintLevel, story)

  return {
    reply: '如果你已经想到了，请直接说出完整答案或关键推理。',
    replyType: 'guide',
    gameStatus: 'playing',
    hintLevel: nextHintLevel,
    progress: 'stall',
    unlockedHints: story.hintLevels.slice(0, nextHintLevel),
    messages: [],
  }
}

function createSafeGuessReply(
  result: 'solved' | 'close' | 'wrong',
  reply: string | undefined,
) {
  if (result === 'solved') {
    return typeof reply === 'string' && reply.trim().length > 0
      ? reply
      : '恭喜，你已经猜中核心答案了。'
  }

  if (result === 'close') {
    return '你已经很接近了，再补全关键细节。'
  }

  return '这个方向还不太对，继续试试别的角度。'
}

function normalizeConceptText(content: string) {
  return content.trim().replace(/[\s，。！？；：、,.!?;:'"“”‘’（）()【】[\]-]/gu, '')
}

function messageMatchesConcept(message: string, concept: string) {
  const normalizedMessage = normalizeConceptText(message)
  const normalizedConcept = normalizeConceptText(concept)

  if (!normalizedMessage || !normalizedConcept) {
    return false
  }

  return (
    normalizedMessage.includes(normalizedConcept) ||
    (normalizedConcept.length >= 4 && normalizedConcept.includes(normalizedMessage))
  )
}

function findJudgmentRule(content: string, story: CaseRuntimeCard) {
  if (!story.judgmentRules || story.judgmentRules.length === 0) {
    return null
  }

  return (
    story.judgmentRules.find((rule) =>
      rule.patterns.some((pattern) => messageMatchesConcept(content, pattern)),
    ) ?? null
  )
}

function createRuleResult(params: {
  rule: JudgmentRule
  hintLevel: number
  story: CaseRuntimeCard
}): GameMessageResult {
  const nextHintLevel = clampHintLevel(
    Math.max(params.hintLevel, params.rule.unlockHintLevel ?? params.hintLevel),
    params.story,
  )

  return {
    reply: params.rule.reply,
    replyType: 'answer',
    gameStatus: 'playing',
    hintLevel: nextHintLevel,
    progress: 'advance',
    unlockedHints: params.story.hintLevels.slice(0, nextHintLevel),
    messages: [],
  }
}

function hasSolvedBySessionConcepts(params: {
  story: CaseRuntimeCard
  messages: ChatMessage[]
}) {
  if (!params.story.solveConcepts || params.story.solveConcepts.length === 0) {
    return false
  }

  const userMessages = params.messages
    .filter((message) => message.role === 'user' && message.type !== 'hint_request')
    .map((message) => message.content)

  if (userMessages.length === 0) {
    return false
  }

  const latestUserMessage = userMessages[userMessages.length - 1] ?? ''
  const matchedGroups = params.story.solveConcepts.map((group) =>
    userMessages.some((message) => group.some((concept) => messageMatchesConcept(message, concept))),
  )
  const latestMessageMatchesAnyGroup = params.story.solveConcepts.some((group) =>
    group.some((concept) => messageMatchesConcept(latestUserMessage, concept)),
  )

  return latestMessageMatchesAnyGroup && matchedGroups.every(Boolean)
}

function normalizeSolvedCoverage(params: {
  story: CaseRuntimeCard
  currentHintLevel: number
  coveredHintLevel?: number
  result: 'solved' | 'close' | 'wrong'
}) {
  const resolvedHintLevel = clampHintLevel(
    Math.max(params.currentHintLevel, params.coveredHintLevel ?? params.currentHintLevel),
    params.story,
  )

  if (params.result === 'solved' && resolvedHintLevel < params.story.hintLevels.length) {
    return {
      result: 'close' as const,
      resolvedHintLevel,
      downgradedFromSolved: true,
    }
  }

  return {
    result: params.result,
    resolvedHintLevel,
    downgradedFromSolved: false,
  }
}

function getConceptProgressHintLevel(params: {
  story: CaseRuntimeCard
  currentHintLevel: number
  payload: Pick<QuestionPayload, 'hintMatchScore' | 'coveredHintLevel'>
}) {
  const { currentHintLevel, payload, story } = params
  const rawHintMatchScore =
    typeof payload.hintMatchScore === 'number' && Number.isFinite(payload.hintMatchScore)
      ? payload.hintMatchScore
      : 0
  const hintMatchScore = Math.min(Math.max(rawHintMatchScore, 0), 1)
  const coveredHintLevel =
    typeof payload.coveredHintLevel === 'number' && Number.isFinite(payload.coveredHintLevel)
      ? payload.coveredHintLevel
      : currentHintLevel

  const nextAllowedHintLevel = currentHintLevel + 1

  if (
    hintMatchScore < QUESTION_HINT_UNLOCK_SCORE ||
    coveredHintLevel !== nextAllowedHintLevel
  ) {
    return clampHintLevel(currentHintLevel, story)
  }

  return clampHintLevel(nextAllowedHintLevel, story)
}

function buildQuestionLikeReply(params: {
  verdict: 'yes' | 'no' | 'irrelevant'
  guessResult?: 'solved' | 'close' | 'wrong'
  rawReply?: string
  nextHintLevel: number
  currentHintLevel: number
}) {
  const { verdict, guessResult, rawReply, nextHintLevel, currentHintLevel } = params
  const fallbackReply =
    guessResult === 'close'
      ? '你已经很接近了，再补全关键细节。'
      : verdict === 'irrelevant'
        ? '这和当前推理方向无关。'
        : '请继续围绕汤面推理。'

  if (
    guessResult === 'close' &&
    nextHintLevel === currentHintLevel &&
    verdict === 'irrelevant'
  ) {
    return typeof rawReply === 'string' && rawReply.trim().length > 0
      ? rawReply.trim()
      : fallbackReply
  }

  return refineQuestionMessage(
    normalizeQuestionReply(verdict, typeof rawReply === 'string' ? rawReply : fallbackReply),
  )
}

export class GameOrchestrator {
  constructor(private readonly aiProvider: AiProvider) {}

  async runAction(params: {
    action: GameAction
    content: string
    hintLevel: number
    messages: ChatMessage[]
    story: CaseRuntimeCard
  }): Promise<GameMessageResult> {
    const trimmedContent = params.content.trim()
    const isYesNoQuestion =
      /[吗么嘛？?]$/u.test(trimmedContent) ||
      ['是否', '是不是', '有没有', '能否', '能不能', '会不会', '可不可以'].some((signal) =>
        trimmedContent.includes(signal),
      )

    if (params.action === 'question' && !isYesNoQuestion) {
      return createInvalidQuestionResult(params.hintLevel, params.story)
    }

    if (
      params.action === 'hint_request' &&
      clampHintLevel(params.hintLevel, params.story) >= params.story.hintLevels.length
    ) {
      return createHintExhaustedResult(params.hintLevel, params.story)
    }

    if ((params.action === 'guess' || params.action === 'inference') && isVagueMetaGuess(trimmedContent)) {
      return createVagueGuessResult(params.hintLevel, params.story)
    }

    if (params.action === 'question' || params.action === 'inference') {
      const matchedRule = findJudgmentRule(trimmedContent, params.story)

      if (matchedRule) {
        return createRuleResult({
          rule: matchedRule,
          hintLevel: params.hintLevel,
          story: params.story,
        })
      }
    }

    const rawContent = await this.aiProvider.complete({
      systemPrompt: buildSystemPrompt({
        action: params.action,
        hintLevel: params.hintLevel,
        story: params.story,
      }),
      userPrompt: buildUserPrompt(params),
    })
    const parsed = parseJsonContent(rawContent)

    if (params.action === 'question') {
      const payload = (parsed ?? {}) as QuestionPayload
      const verdict = normalizeVerdict(payload.verdict)
      const didSolveByReply =
        verdict === 'yes' &&
        hasSolvedSignal(typeof payload.reply === 'string' ? payload.reply : undefined)
      const nextHintLevel = getConceptProgressHintLevel({
        story: params.story,
        currentHintLevel: params.hintLevel,
        payload,
      })
      const progressFallback =
        verdict === 'irrelevant' && nextHintLevel === params.hintLevel ? 'stall' : 'advance'

      return {
        reply: buildQuestionLikeReply({
          verdict,
          rawReply: typeof payload.reply === 'string' ? payload.reply : undefined,
          nextHintLevel,
          currentHintLevel: params.hintLevel,
        }),
        replyType: 'answer',
        gameStatus: didSolveByReply ? 'solved' : 'playing',
        hintLevel: nextHintLevel,
        progress: normalizeProgress(payload.progress, progressFallback),
        unlockedHints: params.story.hintLevels.slice(0, nextHintLevel),
        messages: [],
      }
    }

    if (params.action === 'guess') {
      const payload = (parsed ?? {}) as GuessPayload
      const normalizedResult = normalizeGuessResult(payload.result)
      const rawResult =
        normalizedResult === 'wrong' &&
        hasSolvedSignal(typeof payload.reply === 'string' ? payload.reply : undefined)
          ? 'solved'
          : normalizedResult
      const { result, resolvedHintLevel, downgradedFromSolved } = normalizeSolvedCoverage({
        story: params.story,
        currentHintLevel: params.hintLevel,
        coveredHintLevel: payload.coveredHintLevel,
        result: rawResult,
      })
      const nextHintLevel =
        result === 'solved' || downgradedFromSolved
          ? resolvedHintLevel
          : clampHintLevel(params.hintLevel, params.story)
      const progressFallback =
        result === 'wrong' && nextHintLevel === params.hintLevel ? 'stall' : 'advance'

      return {
        reply: createSafeGuessReply(
          result,
          typeof payload.reply === 'string' ? payload.reply : undefined,
        ),
        replyType: 'answer',
        gameStatus: result === 'solved' ? 'solved' : 'playing',
        hintLevel: nextHintLevel,
        progress: normalizeProgress(payload.progress, progressFallback),
        unlockedHints: params.story.hintLevels.slice(0, nextHintLevel),
        messages: [],
      }
    }

    if (params.action === 'inference') {
      const payload = (parsed ?? {}) as InferencePayload
      const verdict = normalizeVerdict(payload.verdict)
      const normalizedGuessResult = normalizeGuessResult(payload.guessResult)
      const rawResult =
        normalizedGuessResult === 'wrong' &&
        hasSolvedSignal(typeof payload.reply === 'string' ? payload.reply : undefined)
          ? 'solved'
          : normalizedGuessResult
      const { result, resolvedHintLevel, downgradedFromSolved } = normalizeSolvedCoverage({
        story: params.story,
        currentHintLevel: params.hintLevel,
        coveredHintLevel: payload.coveredHintLevel,
        result: rawResult,
      })
      const nextHintLevel =
        result === 'solved' || downgradedFromSolved
          ? resolvedHintLevel
          : getConceptProgressHintLevel({
              story: params.story,
              currentHintLevel: params.hintLevel,
              payload,
            })
      const progressFallback =
        result === 'solved' ||
        result === 'close' ||
        nextHintLevel > params.hintLevel ||
        verdict !== 'irrelevant'
          ? 'advance'
          : 'stall'

      const solvedBySessionConcepts =
        result !== 'solved' &&
        hasSolvedBySessionConcepts({
          story: params.story,
          messages: params.messages,
        })
      const finalResult = solvedBySessionConcepts ? 'solved' : result
      const finalHintLevel = solvedBySessionConcepts
        ? params.story.hintLevels.length
        : nextHintLevel

      return {
        reply:
          finalResult === 'solved'
            ? createSafeGuessReply(
                'solved',
                solvedBySessionConcepts
                  ? '是，你已经还原核心真相了。'
                  : typeof payload.reply === 'string'
                    ? payload.reply
                    : undefined,
              )
            : buildQuestionLikeReply({
                verdict,
                guessResult: result,
                rawReply: typeof payload.reply === 'string' ? payload.reply : undefined,
                nextHintLevel,
                currentHintLevel: params.hintLevel,
              }),
        replyType: 'answer',
        gameStatus: finalResult === 'solved' ? 'solved' : 'playing',
        hintLevel: finalHintLevel,
        progress: normalizeProgress(payload.progress, progressFallback),
        unlockedHints: params.story.hintLevels.slice(0, finalHintLevel),
        messages: [],
      }
    }

    const payload = (parsed ?? {}) as HintPayload
    const nextHintLevel = clampHintLevel(
      Math.max(params.hintLevel, payload.nextHintLevel ?? params.hintLevel + 1),
      params.story,
    )
    const progressFallback = nextHintLevel > params.hintLevel ? 'advance' : 'stall'

    return {
      reply:
        typeof payload.reply === 'string'
          ? payload.reply
          : '已无线索，可继续提问、直接猜答案，或公布答案。',
      replyType: 'hint',
      gameStatus: 'playing',
      hintLevel: nextHintLevel,
      progress: normalizeProgress(payload.progress, progressFallback),
      unlockedHints: params.story.hintLevels.slice(0, nextHintLevel),
      messages: [],
    }
  }

  async buildReview(params: {
    story: CaseRuntimeCard
    messages: ChatMessage[]
    hintLevel: number
    gameStatus: GameStatus
  }): Promise<ResultReview> {
    const rawContent = await this.aiProvider.complete({
      systemPrompt: buildReviewSystemPrompt(),
      userPrompt: buildReviewUserPrompt(params),
    })
    const parsed = parseJsonContent(rawContent)

    return normalizeReviewPayload((parsed ?? {}) as ResultReviewPayload)
  }
}

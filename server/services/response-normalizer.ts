import type { CaseRuntimeCard, ProgressState, ResultReview } from '../types'

export type QuestionPayload = {
  verdict?: string
  reply?: string
  coveredHintLevel?: number
  hintMatchScore?: number
  progress?: string
}

export type GuessPayload = {
  result?: string
  reply?: string
  coveredHintLevel?: number
  progress?: string
}

export type InferencePayload = {
  verdict?: string
  guessResult?: string
  reply?: string
  coveredHintLevel?: number
  hintMatchScore?: number
  progress?: string
}

export type HintPayload = {
  reply?: string
  nextHintLevel?: number
  progress?: string
}

export type ResultReviewPayload = {
  summary?: string
  keyPoints?: string[]
  nextSuggestion?: string
}

const YES_LABEL = '\u662F'
const NO_LABEL = '\u5426'
const IRRELEVANT_LABEL = '\u65E0\u5173'
const CN_COMMA = '\uFF0C'
const LEADING_PUNCTUATION = /^[\uFF0C\u3002\uFF1A\uFF1B\u3001,.;:\s]+/u

export function clampHintLevel(level: number, story: CaseRuntimeCard) {
  return Math.min(Math.max(level, 0), story.hintLevels.length)
}

export function normalizeProgress(
  progress: string | undefined,
  fallback: ProgressState,
): ProgressState {
  return progress === 'advance' || progress === 'stall' ? progress : fallback
}

export function normalizeVerdict(verdict: string | undefined): 'yes' | 'no' | 'irrelevant' {
  return verdict === 'yes' || verdict === 'no' || verdict === 'irrelevant'
    ? verdict
    : 'irrelevant'
}

export function normalizeGuessResult(result: string | undefined): 'solved' | 'close' | 'wrong' {
  return result === 'solved' || result === 'close' || result === 'wrong'
    ? result
    : 'wrong'
}

export function hasSolvedSignal(reply: string | undefined) {
  if (typeof reply !== 'string') {
    return false
  }

  return /\u731C\u5BF9\u4E86|\u731C\u4E2D\u4E86|\u731C\u51FA\u7B54\u6848|\u5DF2\u7ECF\u731C\u51FA|\u547D\u4E2D\u6838\u5FC3\u7B54\u6848|\u8FD8\u539F\u4E86\u6838\u5FC3\u771F\u76F8/u.test(
    reply.trim(),
  )
}

export function normalizeQuestionReply(
  verdict: 'yes' | 'no' | 'irrelevant',
  reply: string,
) {
  const verdictLabel =
    verdict === 'yes' ? YES_LABEL : verdict === 'no' ? NO_LABEL : IRRELEVANT_LABEL

  const cleanedReply = reply
    .trim()
    .replace(
      /^(?:\u662F|\u5426|\u65E0\u5173|yes|no|irrelevant)[\uFF0C\u3002\uFF1A,.;:\s]*/iu,
      '',
    )
    .replace(LEADING_PUNCTUATION, '')
    .trim()

  return cleanedReply ? `${verdictLabel}${CN_COMMA}${cleanedReply}` : verdictLabel
}

export function refineQuestionMessage(rawMessage: string) {
  let normalizedMessage = rawMessage.trim()

  for (const verdictLabel of [YES_LABEL, NO_LABEL, IRRELEVANT_LABEL] as const) {
    const prefix = `${verdictLabel}${CN_COMMA}`

    if (!normalizedMessage.startsWith(prefix)) {
      continue
    }

    let rest = normalizedMessage.slice(prefix.length).replace(LEADING_PUNCTUATION, '')

    if (rest.startsWith('\u7684')) {
      rest = rest.slice(1).replace(LEADING_PUNCTUATION, '')
    }

    normalizedMessage = rest ? `${verdictLabel}${CN_COMMA}${rest}` : verdictLabel
    break
  }

  if (
    /^(?:\u5426|\u4E0D\u662F|\u5E76\u4E0D\u662F|\u5E76\u975E)[\uFF0C\uFF1A].*(?:\u65E0\u5173|\u4E0D\u76F8\u5173|\u63A8\u7406\u65B9\u5411\u65E0\u5173|\u548C\u7B54\u6848\u65E0\u5173|\u548C\u771F\u76F8\u65E0\u5173)/u.test(
      normalizedMessage,
    )
  ) {
    return normalizedMessage.replace(
      /^(?:\u5426|\u4E0D\u662F|\u5E76\u4E0D\u662F|\u5E76\u975E)[\uFF0C\uFF1A]/u,
      `${IRRELEVANT_LABEL}${CN_COMMA}`,
    )
  }

  normalizedMessage = normalizedMessage.replace(
    /^\u5426[\uFF0C,\s]+\u4E0D[\uFF0C\uFF1A,\s]+/u,
    `${NO_LABEL}${CN_COMMA}`,
  )

  return normalizedMessage.replace(/^(?:\u662F|\u5426)[\u7684\uFF0C\uFF1A,\s]*/u, (match) =>
    match.startsWith(YES_LABEL) ? `${YES_LABEL}${CN_COMMA}` : `${NO_LABEL}${CN_COMMA}`,
  )
}

export function parseJsonContent(content: string) {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim()
  const matched = cleaned.match(/\{[\s\S]*\}/)

  if (!matched) {
    return null
  }

  try {
    return JSON.parse(matched[0]) as Record<string, unknown>
  } catch {
    return null
  }
}

export function normalizeReviewPayload(payload: ResultReviewPayload): ResultReview {
  if (
    typeof payload.summary !== 'string' ||
    !Array.isArray(payload.keyPoints) ||
    payload.keyPoints.length === 0 ||
    typeof payload.nextSuggestion !== 'string'
  ) {
    throw new Error('\u7ED3\u679C\u9875 AI \u56DE\u987E\u8FD4\u56DE\u683C\u5F0F\u4E0D\u6B63\u786E\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002')
  }

  return {
    summary: payload.summary.trim(),
    keyPoints: payload.keyPoints
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, 4),
    nextSuggestion: payload.nextSuggestion.trim(),
  }
}

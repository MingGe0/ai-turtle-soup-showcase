import type { CaseRuntimeCard, ChatMessage, GameAction, GameStatus } from '../types'

function getHintConcepts(story: CaseRuntimeCard, index: number) {
  return story.hintConcepts?.[index]?.filter((item) => item.trim().length > 0) ?? [story.hintLevels[index]]
}

export function buildStorySummary(story: CaseRuntimeCard) {
  return [
    `题目标题：${story.title}`,
    `汤面：${story.surface}`,
    `标准答案：${story.solution}`,
    `关键事实：${story.facts.join('；')}`,
    `允许判定为猜中的表达：${story.allowedAnswers.join('；')}`,
    `线索卡槽：${story.hintLevels.map((hint, index) => `${index + 1}. ${hint}`).join('；')}`,
    `每条线索对应的概念别名：${story.hintLevels
      .map((hint, index) => `${index + 1}. ${hint} -> ${getHintConcepts(story, index).join(' / ')}`)
      .join('；')}`,
    story.solveConcepts
      ? `结案概念组：${story.solveConcepts
          .map((group, index) => `${index + 1}. ${group.join(' / ')}`)
          .join('；')}`
      : null,
    story.judgmentRules
      ? `精确判定规则：${story.judgmentRules
          .map((rule, index) => `${index + 1}. ${rule.patterns.join(' / ')} -> ${rule.verdict} / ${rule.reply}`)
          .join('；')}`
      : null,
  ]
    .filter((line): line is string => Boolean(line))
    .join('\n')
}

function buildQuestionLikePrompt(params: {
  actionLabel: 'question' | 'inference'
  hintLevel: number
  story: CaseRuntimeCard
}) {
  const { actionLabel, hintLevel, story } = params
  const maxHintLevel = story.hintLevels.length
  const nextHintIndex = Math.min(hintLevel, Math.max(story.hintLevels.length - 1, 0))
  const nextHintLabel = story.hintLevels[nextHintIndex] ?? '已无线索'
  const nextHintConcepts = getHintConcepts(story, nextHintIndex)

  const baseRules = [
    '你是海龟汤主持人，需要严格按题卡信息主持对局。',
    '必须只输出 JSON，不要输出任何额外文字。',
    `coveredHintLevel 的范围是 0 到 ${maxHintLevel}。`,
    `当前唯一允许解锁的下一条线索文案是：${nextHintLabel}`,
    `这条线索背后的概念别名包括：${nextHintConcepts.join(' / ')}`,
    'hintMatchScore 表示“玩家这次输入”与“当前下一条线索背后的概念”之间的语义相似度，范围 0 到 1。',
    '如果玩家命中了当前线索概念，即使没有复述完全相同的文案，hintMatchScore 也可以给到 0.6 或更高。',
    '严格阶梯规则：只有命中当前下一条线索概念时，coveredHintLevel 才能提升到当前层级 + 1。',
    '如果玩家输入更像后面的线索卡，不能因此提升 coveredHintLevel，也不能提前解锁当前层。',
    '只有当输入与事实、答案、人物动机、身体状态、关键动作、关键道具、因果链都没有关系时，才返回 irrelevant。',
    '如果输入方向相关但表述不够精确，也要优先返回 yes 或 no，并在 reply 里温和纠偏，不要轻易返回 irrelevant。',
    '只要玩家这次输入明确命中了当前下一条线索概念，并且 hintMatchScore >= 0.6，就返回对应的 coveredHintLevel。',
    '如果题卡中提供了“精确判定规则”，必须优先遵守，不要把含义不同的说法混为一谈。',
    'progress 只允许为 advance 或 stall。有实质推进时返回 advance；无关、重复、无推进时返回 stall。',
    'reply 必须简短、自然，不要直接泄露完整答案。',
  ]

  if (actionLabel === 'question') {
    return [
      ...baseRules,
      '用户当前输入已经被外层分类为 question，只需要判断是、否、无关。',
      'JSON 结构必须是：{"verdict":"yes|no|irrelevant","reply":"中文短句","coveredHintLevel":数字,"hintMatchScore":0到1之间的小数,"progress":"advance|stall"}。',
      buildStorySummary(story),
    ].join('\n')
  }

  return [
    ...baseRules,
    '用户当前输入是一条自由推理发言，既可能是在问关键事实，也可能已经在陈述答案。',
    '你需要同时判断：它的事实方向是否成立、它是否已经足以算作猜中、它触达了哪一层线索概念。',
    'JSON 结构必须是：{"verdict":"yes|no|irrelevant","guessResult":"solved|close|wrong","reply":"中文短句","coveredHintLevel":数字,"hintMatchScore":0到1之间的小数,"progress":"advance|stall"}。',
    '如果玩家已经准确说出核心真相，而且覆盖到了最后一层关键链路，guessResult 才能返回 solved。',
    `如果 coveredHintLevel 小于 ${maxHintLevel}，即使方向很对，也只能返回 close 或 wrong，不能返回 solved。`,
    '如果玩家方向明显接近真相但还缺关键事实，guessResult 返回 close。',
    '如果只是普通相关推理，不是完整猜中，也不是明显接近完整答案，guessResult 返回 wrong。',
    buildStorySummary(story),
  ].join('\n')
}

export function buildSystemPrompt(params: {
  action: GameAction
  hintLevel: number
  story: CaseRuntimeCard
}) {
  const { action, hintLevel, story } = params
  const storySummary = buildStorySummary(story)
  const maxHintLevel = story.hintLevels.length

  if (action === 'question') {
    return buildQuestionLikePrompt({ actionLabel: 'question', hintLevel, story })
  }

  if (action === 'inference') {
    return buildQuestionLikePrompt({ actionLabel: 'inference', hintLevel, story })
  }

  if (action === 'guess') {
    return [
      '你是海龟汤主持人，需要判断玩家猜测是否命中真相。',
      '必须只输出 JSON，不要输出任何额外文字。',
      'JSON 结构必须是：{"result":"solved|close|wrong","reply":"中文短句","coveredHintLevel":数字,"progress":"advance|stall"}。',
      `coveredHintLevel 的范围是 0 到 ${maxHintLevel}。`,
      '如果玩家猜测已经覆盖新的线索层，coveredHintLevel 应相应提升。',
      `只有 coveredHintLevel 达到 ${maxHintLevel} 且猜中核心答案时，result 才能返回 solved。`,
      '如果只说到中间线索或单个关键事实，应该返回 close，不要提前判 solved。',
      'solved 表示猜中核心答案，close 表示接近但不完整，wrong 表示偏离。',
      'reply 要温和、明确，不要直接剧透完整答案。',
      storySummary,
    ].join('\n')
  }

  return [
    '你是海龟汤主持人，需要按提示层级给出下一条尚未覆盖的提示。',
    '必须只输出 JSON，不要输出任何额外文字。',
    'JSON 结构必须是：{"reply":"提示：...","nextHintLevel":数字,"progress":"advance|stall"}。',
    `当前已经覆盖的提示层数是 ${hintLevel}，总提示层数是 ${maxHintLevel}。`,
    `你只能给出第 ${Math.min(hintLevel + 1, maxHintLevel)} 层尚未覆盖的提示，不要重复更浅层提示。`,
    '如果已经没有更多提示，返回“已无线索，可继续提问、直接猜答案，或公布答案。”并保持 nextHintLevel 不变。',
    '不要直接公布完整答案，不要跳级。',
    storySummary,
  ].join('\n')
}

export function buildUserPrompt(params: {
  action: GameAction
  content: string
  hintLevel: number
  messages: ChatMessage[]
  story: CaseRuntimeCard
}) {
  const history = params.messages
    .map(
      (message, index) =>
        `${index + 1}. ${message.role === 'user' ? '玩家' : '主持人'}[${message.type}]：${message.content}`,
    )
    .join('\n')

  if (params.action === 'hint_request') {
    return [
      `当前已覆盖提示层数：${params.hintLevel} / ${params.story.hintLevels.length}`,
      `下一条未覆盖提示应优先参考：${params.story.hintLevels[params.hintLevel] ?? '提示已用完'}`,
      history ? `完整对话历史：\n${history}` : '当前还没有有效对话历史。',
    ].join('\n\n')
  }

  return [
    `当前动作：${params.action}`,
    `玩家本轮输入：${params.content}`,
    history ? `完整对话历史：\n${history}` : '当前还没有有效对话历史。',
  ].join('\n\n')
}

export function buildReviewSystemPrompt() {
  return [
    '你是海龟汤结果页的总结助手。',
    '你只能基于题卡信息和聊天记录，生成一段简短中文回顾。',
    '必须只输出 JSON，不要输出任何额外文字。',
    'JSON 结构必须是：{"summary":"中文摘要","keyPoints":["点1","点2"],"nextSuggestion":"一句下一个建议"}。',
    'summary 控制在 50 到 90 字之间。',
    'keyPoints 提炼 2 到 4 条关键推理点，不要照抄完整答案。',
    'nextSuggestion 保持一句自然中文，不要超过 30 字。',
  ].join('\n')
}

export function buildReviewUserPrompt(params: {
  story: CaseRuntimeCard
  messages: ChatMessage[]
  hintLevel: number
  gameStatus: GameStatus
}) {
  const history = params.messages
    .map(
      (message, index) =>
        `${index + 1}. ${message.role === 'user' ? '玩家' : '主持人'}[${message.type}]：${message.content}`,
    )
    .join('\n')

  return [
    `题目：${params.story.title}`,
    `汤面：${params.story.surface}`,
    `完整答案：${params.story.solution}`,
    `关键事实：${params.story.facts.join('；')}`,
    `已推进线索：${params.hintLevel}/${params.story.hintLevels.length}`,
    `对局状态：${params.gameStatus}`,
    history ? `聊天记录：\n${history}` : '聊天记录为空。',
  ].join('\n\n')
}

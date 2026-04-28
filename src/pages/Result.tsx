/* eslint-disable react-refresh/only-export-components */
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import homeDetectivePortrait from '../assets/home-detective-halfbody.png'
import { getRuntimeCaseById } from '../../server/data/cases'
import ReviewNotebook from '../components/ReviewNotebook'
import StoryReveal from '../components/StoryReveal'
import { getStoryByCaseId, playableStories, stories } from '../data/stories'
import { trackEvent } from '../services/analytics'
import { fetchGameSession, requestResultReview } from '../services/api'
import { useIsDesktopLayout } from '../hooks/useIsDesktopLayout'
import { clearActiveGame, loadResultSession } from '../services/storage'
import { mysteryTheme } from '../styles/mysteryTheme'
import type { ChatMessage, Difficulty, GameStatus, ResultReview } from '../types/game'

const difficultyLabels: Record<Difficulty, string> = {
  easy: '入门',
  medium: '标准',
  hard: '进阶',
}

const endingLabels: Record<GameStatus, string> = {
  idle: '未完成',
  playing: '进行中',
  solved: '成功解开',
  revealed: '主动揭晓',
}

function buildFallbackReview(params: {
  title: string
  hintLevel: number
  keyPoints: string[]
}): ResultReview {
  const safeKeyPoints =
    params.keyPoints.length > 0
      ? params.keyPoints.slice(0, 3)
      : ['先回到题面重看异常点。', '再对照聊天记录找推进节点。', '最后确认揭晓和线索是否对得上。']

  return {
    summary: `这局你一共推进了 ${params.hintLevel} 条线索，已经围绕《${params.title}》完成了一次结构化复盘。`,
    keyPoints: safeKeyPoints,
    nextSuggestion: '如果你已经理清真相，可以继续挑战同难度的下一题。',
  }
}

function countUserTurns(messages: Array<{ role: string; type: string }>) {
  return messages.filter(
    (message) =>
      message.role === 'user' &&
      (message.type === 'question' || message.type === 'guess' || message.type === 'inference'),
  ).length
}

function countHintRequests(messages: Array<{ type: string }>) {
  return messages.filter((message) => message.type === 'hint_request').length
}

function getDifficultyLabel(difficulty: Difficulty) {
  return difficultyLabels[difficulty]
}

function getEndingLabel(gameStatus: GameStatus) {
  return endingLabels[gameStatus]
}

function getResultHeroContent(gameStatus: GameStatus) {
  if (gameStatus === 'solved') {
    return {
      title: '恭喜，推理成功！',
      titleLines: ['恭喜，', '推理成功！'],
      description: '你已经把真相完整拼出来了。',
      heroClassName: mysteryTheme.resultHeroSolved,
    }
  }

  return {
    title: '真相已经揭晓',
    titleLines: ['真相已经揭晓'],
    description: '这局也完成了完整回顾，可以继续挑战下一题。',
    heroClassName: mysteryTheme.resultHeroRevealed,
  }
}

function buildReasoningPoints(facts: string[] | undefined, fallbackPoints: string[]) {
  const sourcePoints =
    facts && facts.length > 0 ? facts.slice(0, 3) : fallbackPoints.slice(0, 3)
  const leadLabels = ['先确认：', '再补足：', '最后判断：']

  return sourcePoints.map((point, index) => `${leadLabels[index] ?? ''}${point}`)
}

function formatSessionDuration(messages: ChatMessage[]) {
  if (messages.length < 2) {
    return '<1min'
  }

  const timestamps = messages
    .map((message) => message.timestamp)
    .filter((timestamp) => Number.isFinite(timestamp))
    .sort((left, right) => left - right)

  if (timestamps.length < 2) {
    return '<1min'
  }

  const durationSeconds = Math.max(
    1,
    Math.round((timestamps[timestamps.length - 1] - timestamps[0]) / 1000),
  )

  if (durationSeconds < 60) {
    return '<1min'
  }

  const minutes = Math.floor(durationSeconds / 60)
  const seconds = durationSeconds % 60

  return seconds === 0 ? `${minutes}min` : `${minutes}min ${seconds}s`
}

function pickRandomIndex(length: number, randomSource?: () => number) {
  if (length <= 0) {
    return -1
  }

  const nextRandom =
    randomSource ??
    (() => {
      const cryptoObject = globalThis.crypto

      if (cryptoObject?.getRandomValues) {
        const values = new Uint32Array(1)
        cryptoObject.getRandomValues(values)
        return values[0] / 0xffffffff
      }

      return Math.random()
    })

  const rawValue = nextRandom()
  const normalizedValue = Number.isFinite(rawValue) ? rawValue : 0
  const boundedValue = normalizedValue < 0 ? 0 : normalizedValue

  return Math.min(length - 1, Math.floor(boundedValue * length))
}

function pickDifferentCaseId(caseId: string, randomSource?: () => number) {
  const candidates = playableStories.filter((story) => story.caseId !== caseId)

  if (candidates.length === 0) {
    return null
  }

  return candidates[pickRandomIndex(candidates.length, randomSource)]?.caseId ?? null
}

function pickDifferentPlayableCaseId(caseId: string) {
  const candidates = playableStories.filter((story) => story.caseId !== caseId)

  if (candidates.length === 0) {
    return null
  }

  const currentIndex = playableStories.findIndex((story) => story.caseId === caseId)

  if (currentIndex === -1) {
    return candidates[0]?.caseId ?? null
  }

  for (let offset = 1; offset < playableStories.length; offset += 1) {
    const candidate = playableStories[(currentIndex + offset) % playableStories.length]

    if (candidate.caseId !== caseId) {
      return candidate.caseId
    }
  }

  return candidates[0]?.caseId ?? null
}

export function pickRecommendedNextCaseId(caseId: string) {
  const currentStory = getStoryByCaseId(caseId)

  if (!currentStory) {
    return pickDifferentCaseId(caseId)
  }

  const sameDifficultyStories = stories.filter(
    (story) =>
      story.caseId !== caseId &&
      !story.isGuide &&
      story.difficulty === currentStory.difficulty,
  )

  if (sameDifficultyStories.length === 0) {
    return pickDifferentPlayableCaseId(caseId)
  }

  const currentIndex = playableStories.findIndex((story) => story.caseId === caseId)

  if (currentIndex === -1) {
    return sameDifficultyStories[0]?.caseId ?? null
  }

  for (let offset = 1; offset < playableStories.length; offset += 1) {
    const candidate = playableStories[(currentIndex + offset) % playableStories.length]

    if (
      candidate.caseId !== caseId &&
      candidate.difficulty === currentStory.difficulty
    ) {
      return candidate.caseId
    }
  }

  return sameDifficultyStories[0]?.caseId ?? null
}

export function pickRandomNextCaseId(caseId: string, randomSource?: () => number) {
  return pickDifferentCaseId(caseId, randomSource)
}

type ResultScreenProps = {
  caseId: string
}

function ResultScreen({ caseId }: ResultScreenProps) {
  const isDesktopLayout = useIsDesktopLayout()
  const story = getStoryByCaseId(caseId)
  const runtimeCase = useMemo(() => getRuntimeCaseById(caseId), [caseId])
  const persistedSession = useMemo(() => loadResultSession(caseId), [caseId])
  const [messages, setMessages] = useState<ChatMessage[]>(persistedSession?.chatMessages ?? [])
  const [hintLevel, setHintLevel] = useState(persistedSession?.hintLevel ?? 0)
  const [gameStatus, setGameStatus] = useState<GameStatus>(persistedSession?.gameStatus ?? 'idle')
  const [solution, setSolution] = useState(persistedSession?.solution ?? '')
  const [unlockedHints, setUnlockedHints] = useState<string[]>(persistedSession?.unlockedHints ?? [])
  const [isLoading, setIsLoading] = useState(Boolean(persistedSession?.sessionId))
  const [fallbackUsed, setFallbackUsed] = useState(false)
  const [isMobileReasoningOpen, setIsMobileReasoningOpen] = useState(false)

  useEffect(() => {
    setMessages(persistedSession?.chatMessages ?? [])
    setHintLevel(persistedSession?.hintLevel ?? 0)
    setGameStatus(persistedSession?.gameStatus ?? 'idle')
    setSolution(persistedSession?.solution ?? '')
    setUnlockedHints(persistedSession?.unlockedHints ?? [])
    setIsLoading(Boolean(persistedSession?.sessionId))
    setFallbackUsed(false)
    setIsMobileReasoningOpen(false)
  }, [persistedSession])

  const fallbackReview = useMemo(() => {
    if (!story) {
      return null
    }

    const fallbackKeyPoints =
      unlockedHints.length > 0 ? unlockedHints : runtimeCase?.hintLevels.slice(0, 3) ?? []

    return buildFallbackReview({
      title: story.title,
      hintLevel,
      keyPoints: fallbackKeyPoints,
    })
  }, [hintLevel, runtimeCase, story, unlockedHints])

  const [review, setReview] = useState<ResultReview | null>(fallbackReview)

  useEffect(() => {
    setReview(fallbackReview)
  }, [fallbackReview])

  const recommendedCaseId = useMemo(() => pickRecommendedNextCaseId(caseId), [caseId])
  const randomCaseId = useMemo(() => pickRandomNextCaseId(caseId), [caseId])
  const recommendedStory = useMemo(
    () => (recommendedCaseId ? getStoryByCaseId(recommendedCaseId) : null),
    [recommendedCaseId],
  )

  const questionCount = useMemo(() => countUserTurns(messages), [messages])
  const hintUsageCount = useMemo(() => countHintRequests(messages), [messages])
  const endingLabel = getEndingLabel(gameStatus)
  const resultHero = getResultHeroContent(gameStatus)
  const actualDurationLabel = useMemo(() => formatSessionDuration(messages), [messages])
  const completeClues = useMemo(() => {
    if (runtimeCase?.hintLevels.length) {
      return runtimeCase.hintLevels.slice(0, 3)
    }

    return review?.keyPoints.slice(0, 3) ?? []
  }, [review, runtimeCase])
  const completeReasoningPoints = useMemo(
    () => buildReasoningPoints(runtimeCase?.facts, completeClues),
    [completeClues, runtimeCase],
  )
  const unlockedKeyPointCount = useMemo(
    () => Math.min(unlockedHints.length, completeClues.length),
    [completeClues.length, unlockedHints.length],
  )
  const revealSurface = story?.surface ?? '当前没有找到题面摘要。'
  const revealSolution = solution || runtimeCase?.solution || '当前暂无真相正文，请先完成一局对局。'

  function handleNextGameClick(source: 'recommended' | 'random' | 'list') {
    trackEvent('next_game', {
      source,
      previousCaseId: caseId,
    })
  }

  useEffect(() => {
    if (!story) {
      return
    }

    trackEvent('page_view', {
      pageName: 'result',
      caseId: story.caseId,
    })
    clearActiveGame()
  }, [story])

  useEffect(() => {
    if (!story) {
      return
    }

    const currentStory = story
    const currentStoryRuntime = runtimeCase
    let cancelled = false

    async function hydrateResult() {
      if (!persistedSession?.sessionId) {
        setIsLoading(false)
        return
      }

      const [sessionResult, reviewResult] = await Promise.allSettled([
        fetchGameSession(persistedSession.sessionId),
        requestResultReview(persistedSession.sessionId),
      ])

      if (cancelled) {
        return
      }

      if (sessionResult.status === 'fulfilled') {
        setMessages(sessionResult.value.messages)
        setHintLevel(sessionResult.value.hintLevel)
        setGameStatus(sessionResult.value.gameStatus)
        setSolution(sessionResult.value.solution ?? persistedSession.solution ?? '')
        setUnlockedHints(sessionResult.value.unlockedHints)
      }

      if (reviewResult.status === 'fulfilled') {
        setReview(reviewResult.value)
      } else {
        setFallbackUsed(true)
        setReview(
          buildFallbackReview({
            title: currentStory.title,
            hintLevel:
              sessionResult.status === 'fulfilled'
                ? sessionResult.value.hintLevel
                : persistedSession.hintLevel,
            keyPoints:
              sessionResult.status === 'fulfilled'
                ? sessionResult.value.unlockedHints.length > 0
                  ? sessionResult.value.unlockedHints
                  : currentStoryRuntime?.hintLevels.slice(0, 3) ?? []
                : persistedSession.unlockedHints && persistedSession.unlockedHints.length > 0
                  ? persistedSession.unlockedHints
                  : currentStoryRuntime?.hintLevels.slice(0, 3) ?? [],
          }),
        )
      }

      setIsLoading(false)
    }

    void hydrateResult()

    return () => {
      cancelled = true
    }
  }, [persistedSession, runtimeCase, story])

  if (!story) {
    return (
      <div className="min-h-screen bg-[#221914] px-4 py-5 text-[#f5e6c8] sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className={mysteryTheme.sceneShell}>
            <div className="px-6 py-8 sm:px-8">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#c7a26e]">
                Case Missing
              </p>
              <h1 className="mt-3 font-display text-4xl text-[#fff4db]">结算页面</h1>
              <h2 className="mt-4 text-2xl font-semibold text-[#fff4db]">没有找到这道题</h2>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[#e2cfab]">
                当前题目可能不存在，或者已经从题库里移除了。
              </p>
              <Link className={`mt-6 inline-flex ${mysteryTheme.primaryButton} px-5 py-3`} to="/">
                返回首页
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!review) {
    return null
  }

  const recommendedHref = `/game/${recommendedCaseId ?? caseId}`
  const randomHref = `/game/${randomCaseId ?? recommendedCaseId ?? caseId}`
  const mobileReasoningButtonLabel = `关键推理点 ${unlockedKeyPointCount}/${completeReasoningPoints.length}`

  const desktopContent = (
    <section
      className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-4 lg:grid-cols-[0.84fr_1.16fr] lg:grid-rows-[auto_minmax(0,1fr)]"
      data-testid="result-overview-grid"
    >
      <section
        className={`${mysteryTheme.resultHeroBase} ${resultHero.heroClassName} lg:col-start-1 lg:row-start-1`}
        data-testid="result-hero"
      >
        <div className="flex h-full items-center gap-5 sm:gap-6">
          <div
            className="relative flex h-[96px] w-[96px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#d8c3a1] bg-[linear-gradient(180deg,rgba(255,252,246,0.98),rgba(243,233,216,0.94))] shadow-[0_8px_18px_rgba(82,53,30,0.08)]"
            data-testid="result-hero-avatar"
          >
            <img
              alt="结果页探长头像"
              className="absolute left-[36%] top-[4px] h-[160px] w-auto max-w-none -translate-x-1/2 object-contain object-top"
              src={homeDetectivePortrait}
            />
          </div>
          <div className="min-w-0 pr-2 text-ink">
            <p className={mysteryTheme.mossEyebrow}>结果揭晓</p>
            <h1 className="mt-2 font-display text-[2rem] leading-[1.02] text-ink sm:text-[2.15rem]">
              {resultHero.titleLines.map((line) => (
                <span className="block" key={line}>
                  {line}
                </span>
              ))}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-7 text-ink/76 sm:text-base">
              {resultHero.description}
            </p>
          </div>
        </div>
      </section>

      <section
        className="min-h-0 overflow-hidden lg:col-span-2 lg:row-start-2"
        data-layout-reference="case-desk"
        data-testid="result-layout"
      >
        <div className="grid h-full min-h-0 gap-4 lg:grid-cols-[0.84fr_1.16fr]">
          <div className="min-h-0 h-full overflow-hidden" data-testid="result-review-paper">
            <ReviewNotebook
              actualDurationLabel={actualDurationLabel}
              caseTitle={story.title}
              endingLabel={endingLabel}
              fallbackUsed={fallbackUsed}
              hintUsageCount={hintUsageCount}
              isLoading={isLoading}
              keyPoints={completeReasoningPoints}
              questionCount={questionCount}
              summary={review}
              unlockedKeyPointCount={unlockedKeyPointCount}
            />
          </div>

          <div className="min-h-0 h-full overflow-hidden" data-testid="result-truth-paper">
            <StoryReveal
              keyPoints={completeClues}
              solution={revealSolution}
              surface={revealSurface}
              unlockedKeyPointCount={unlockedKeyPointCount}
            />
          </div>
        </div>
      </section>

      <section
        className={`flex min-h-[128px] flex-col px-5 py-5 lg:col-start-2 lg:row-start-1 lg:px-6 lg:py-5 ${mysteryTheme.deskPaper}`}
        data-testid="result-next-paper"
      >
        <div
          className="flex h-full flex-col justify-between gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-5"
          data-testid="result-cta-panel"
        >
          <div className="max-w-xl self-start">
            <p className={mysteryTheme.mossEyebrow}>继续挑战</p>
            <div className="mt-3 space-y-1.5">
              <p className="font-display text-[1.9rem] leading-none text-ink sm:text-[2.05rem]">
                下一题推荐：
              </p>
              <p className="text-xl font-semibold text-ink">
                {recommendedStory
                  ? recommendedStory.title + '（' + getDifficultyLabel(recommendedStory.difficulty) + '）'
                  : '下一题已经准备好了'}
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-3 text-sm font-medium lg:self-center lg:justify-end">
            <Link
              className={`${mysteryTheme.returnHallButton} px-5 py-3`}
              onClick={() => handleNextGameClick('list')}
              to="/"
            >
              返回大厅
            </Link>
            <Link
              className={`${mysteryTheme.returnHallButton} px-5 py-3`}
              onClick={() => handleNextGameClick('recommended')}
              to={recommendedHref}
            >
              下一题推荐
            </Link>
          </nav>
        </div>
      </section>
    </section>
  )

  const mobileContent = (
    <section className="flex h-full min-h-0 flex-col" data-testid="result-overview-grid">
      <section
        className="min-h-0 flex-1 overflow-hidden"
        data-layout-reference="mobile-truth-first"
        data-testid="result-layout"
      >
        <article
          className={`relative flex h-full min-h-0 flex-col overflow-hidden rounded-[24px] px-3 py-3 ${mysteryTheme.deskPaperStrong}`}
          data-testid="result-mobile-dossier"
        >
          <div className="flex min-h-0 flex-1 flex-col px-3 py-3 text-ink">
            <section className="shrink-0">
              <div className="flex items-center gap-3.5">
                <div
                  className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#d8c3a1] bg-[linear-gradient(180deg,rgba(255,252,246,0.98),rgba(243,233,216,0.94))] shadow-[0_8px_18px_rgba(82,53,30,0.08)]"
                  data-testid="result-hero-avatar"
                >
                  <img
                    alt="结果页探长头像"
                    className="absolute left-[38%] top-[2px] h-[118px] w-auto max-w-none -translate-x-1/2 object-contain object-top"
                    src={homeDetectivePortrait}
                  />
                </div>
                <div className="min-w-0 flex-1 text-ink">
                  <h1 className="font-display text-[2rem] leading-[1.02] text-ink">
                    {resultHero.titleLines.map((line) => (
                      <span className="block" key={line}>
                        {line}
                      </span>
                    ))}
                  </h1>
                </div>
              </div>

              <div className="mt-4">
                <p className={mysteryTheme.mossEyebrow}>真相档案</p>
                <h2 className="mt-2 font-display text-[1.9rem] leading-none text-ink">{story.title}</h2>
              </div>
            </section>

            <div className="mt-4 min-h-0 flex-1 border-y border-[#dcc6a0]">
              <div
                className="result-mobile-scrollbar h-full overflow-y-auto py-3 pr-1"
                data-testid="result-mobile-scroll-zone"
              >
                <section data-testid="truth-article">
                  <h3 className="text-sm font-semibold text-ink">真相正文</h3>
                  <p className="mt-2 text-[0.98rem] leading-7 text-ink/88">{revealSolution}</p>
                </section>

                <section className="mt-4 border-t border-[#dcc6a0] pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className={mysteryTheme.sectionEyebrow}>侦探卷宗</p>
                    <button
                      aria-expanded={isMobileReasoningOpen}
                      aria-label={mobileReasoningButtonLabel}
                      className={`${mysteryTheme.returnHallButton} px-3 py-1.5 text-xs`}
                      onClick={() => setIsMobileReasoningOpen((current) => !current)}
                      type="button"
                    >
                      {mobileReasoningButtonLabel}
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[0.92rem] leading-7 text-ink/88">
                    <p className="whitespace-nowrap">· 提问次数：{questionCount}</p>
                    <p className="whitespace-nowrap">· 使用提示：{hintUsageCount}</p>
                    <p className="whitespace-nowrap">· 用时：{actualDurationLabel}</p>
                    <p className="whitespace-nowrap">· 结果：{endingLabel}</p>
                  </div>

                  {(isLoading || fallbackUsed) && (
                    <div className="mt-3 space-y-2">
                      {isLoading ? <p className="text-sm leading-6 text-ink/72">正在整理这局的推理回顾...</p> : null}
                      {fallbackUsed ? <p className="text-sm leading-6 text-ink/72">当前展示的是本地回顾版本。</p> : null}
                    </div>
                  )}

                  {isMobileReasoningOpen ? (
                    <ul
                      className="mt-3 space-y-2 border-t border-[#dcc6a0] pt-3 text-[0.98rem] leading-7 text-ink/88"
                      data-testid="mobile-review-keypoints"
                    >
                      {completeReasoningPoints.map((point, index) => {
                        const touched = index < unlockedKeyPointCount

                        return (
                          <li className="flex items-start gap-2.5" key={point}>
                            <span
                              className={`${mysteryTheme.compactPill} mt-0.5 flex h-6 w-6 shrink-0 px-0 ${
                                touched
                                  ? 'border-[#c98869]/45 bg-[rgba(247,226,213,0.78)] text-[#7d4126]'
                                  : 'border-[#d9c2a1] text-ink'
                              }`}
                            >
                              {index + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="max-w-full">
                                <span className={touched ? 'font-medium text-ink' : 'text-ink/88'}>
                                  {point}
                                  {touched ? (
                                    <span
                                      className="ml-2 inline-flex translate-y-[-1px] rotate-[6deg] items-center justify-center rounded-[999px] border border-[#a64638] bg-[linear-gradient(180deg,rgba(201,94,82,0.96),rgba(160,55,44,0.94))] px-2 py-[0.08rem] text-[0.6rem] font-semibold tracking-[0.08em] text-[#fff7f2] shadow-[0_3px_8px_rgba(120,32,22,0.18)] align-middle"
                                      data-testid="mobile-review-keypoint-status"
                                    >
                                      已触达
                                    </span>
                                  ) : null}
                                </span>
                              </div>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  ) : null}
                </section>
              </div>
            </div>

            <section className="shrink-0 pt-3">
              <div className="space-y-3" data-testid="result-cta-panel">
                <div>
                  <p className={mysteryTheme.mossEyebrow}>继续挑战</p>
                  <p className="mt-2 text-base font-semibold leading-6 text-ink">
                    {recommendedStory
                      ? `下一题推荐：${recommendedStory.title}`
                      : '下一题已经准备好了'}
                  </p>
                </div>

                <Link
                  aria-label="下一题推荐"
                  className="flex w-full items-center justify-center rounded-[18px] border border-[#b97f3f] bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.22),transparent_58%),repeating-linear-gradient(0deg,rgba(125,89,44,0.025)_0px,rgba(125,89,44,0.025)_1px,transparent_1px,transparent_10px),linear-gradient(180deg,#e9c27a,#d89b44)] px-4 py-3.5 text-[1.02rem] font-semibold text-[#3f2615] shadow-[0_10px_18px_rgba(95,58,27,0.16),inset_0_1px_0_rgba(255,255,255,0.35)] transition hover:-translate-y-px hover:shadow-[0_12px_20px_rgba(95,58,27,0.2)]"
                  data-testid="result-mobile-primary-action"
                  onClick={() => handleNextGameClick('recommended')}
                  to={recommendedHref}
                >
                  下一题推荐
                </Link>

                <nav
                  className="grid grid-cols-2 gap-2 rounded-[18px] border border-[#dfc79f] bg-[rgba(255,249,238,0.56)] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]"
                  data-testid="result-mobile-secondary-actions"
                >
                  <Link
                    aria-label="随机来一题"
                    className="flex items-center justify-center rounded-[14px] border border-[#d8bc8f] bg-[linear-gradient(180deg,rgba(255,252,247,0.98),rgba(246,236,217,0.92))] px-3 py-2.5 text-sm font-medium text-ink shadow-[0_4px_8px_rgba(83,52,27,0.06)] transition hover:-translate-y-px"
                    onClick={() => handleNextGameClick('random')}
                    to={randomHref}
                  >
                    随机来一题
                  </Link>
                  <Link
                    aria-label="返回大厅"
                    className="flex items-center justify-center rounded-[14px] border border-[#d8bc8f] bg-[linear-gradient(180deg,rgba(255,252,247,0.98),rgba(246,236,217,0.92))] px-3 py-2.5 text-sm font-medium text-ink shadow-[0_4px_8px_rgba(83,52,27,0.06)] transition hover:-translate-y-px"
                    onClick={() => handleNextGameClick('list')}
                    to="/"
                  >
                    返回大厅
                  </Link>
                </nav>
              </div>
            </section>
          </div>
        </article>
      </section>
    </section>
  )

  return (
    <div className="h-[100dvh] overflow-hidden bg-[#21160f] px-3 py-3 text-[#f5e6c8] sm:px-4 sm:py-4 lg:h-screen lg:px-5 lg:py-4">
      <div className={`mx-auto h-full w-full ${isDesktopLayout ? 'max-w-[1420px]' : 'max-w-[430px]'}`}>
        <div
          className={`flex h-full flex-col ${isDesktopLayout ? `p-3 sm:p-4 ${mysteryTheme.deskShell}` : ''}`}
          data-mobile-layout="fullscreen"
          data-testid="result-scene"
        >
          <main
            className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4"
            data-scroll-region="internal"
            data-testid="result-main-scroll-region"
          >
            {isDesktopLayout ? desktopContent : mobileContent}
          </main>
        </div>
      </div>
    </div>
  )
}

function Result() {
  const { caseId = 'unknown' } = useParams()

  return <ResultScreen key={caseId} caseId={caseId} />
}

export default Result



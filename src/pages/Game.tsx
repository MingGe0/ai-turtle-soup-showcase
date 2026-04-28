import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import ChatBox from '../components/ChatBox'
import { GUIDE_CASE_ID, getStoryByCaseId } from '../data/stories'
import { trackEvent } from '../services/analytics'
import { fetchGameSession, revealGame, sendGameMessage, startGame } from '../services/api'
import {
  clearActiveGame,
  loadActiveGame,
  saveActiveGame,
  saveResultSession,
  setGuideCompleted,
} from '../services/storage'
import { useIsDesktopLayout } from '../hooks/useIsDesktopLayout'
import { mysteryTheme } from '../styles/mysteryTheme'
import type {
  ChatMessage,
  Difficulty,
  GameAction,
  GameSessionSnapshot,
  GameStatus,
  InputMode,
} from '../types/game'

function createGuideMessage(content = '先从一个是非问题开始吧。'): ChatMessage {
  return {
    id: `guide-${Date.now()}`,
    role: 'assistant',
    content,
    type: 'guide',
    timestamp: Date.now(),
  }
}

function createOptimisticUserMessage(content: string, type: GameAction): ChatMessage {
  return {
    id: `local-${type}-${Date.now()}`,
    role: 'user',
    content: type === 'hint_request' ? '给我一个提示' : content.trim(),
    type,
    timestamp: Date.now(),
  }
}

type GameScreenProps = {
  caseId: string
}

type GuideSuggestion = {
  label: string
  mode: InputMode
  note: string
}

type GuidePlan = {
  step: number
  totalSteps: number
  title: string
  description: string
  suggestion: GuideSuggestion
  lockedInput: boolean
}

const tutorialFlow: GuidePlan[] = [
  {
    step: 1,
    totalSteps: 4,
    title: '\u5148\u786e\u8ba4\u662f\u5426\u548c\u719f\u4eba\u6709\u5173\u3002',
    description: '\u65b0\u624b\u5c40\u70b9\u6309\u94ae\u5373\u53ef\uff0c\u6211\u4f1a\u5e2e\u4f60\u53d1\u95ee\u3002',
    suggestion: {
      label: '\u8fd9\u548c\u67d0\u4e2a\u719f\u4eba\u6709\u5173\u5417\uff1f',
      mode: 'question',
      note: '\u5148\u786e\u8ba4\u6545\u4e8b\u662f\u5426\u56f4\u7ed5\u4eba\u7269\u5173\u7cfb\u5c55\u5f00\u3002',
    },
    lockedInput: true,
  },
  {
    step: 2,
    totalSteps: 4,
    title: '\u7ee7\u7eed\u786e\u8ba4\u4fe1\u4ef6\u7684\u6027\u8d28\u3002',
    description: '\u7b2c\u4e8c\u6b65\u786e\u8ba4\u4fe1\u7bb1\u91cc\u662f\u4e0d\u662f\u5199\u7ed9\u719f\u4eba\u7684\u5185\u5bb9\u3002',
    suggestion: {
      label: '\u4fe1\u7bb1\u91cc\u653e\u7684\u662f\u5199\u7ed9\u719f\u4eba\u7684\u5185\u5bb9\u5417\uff1f',
      mode: 'question',
      note: '\u8fd9\u4e2a\u95ee\u9898\u4f1a\u63a8\u8fdb\u5230\u7b2c\u4e8c\u5c42\u7ebf\u7d22\u3002',
    },
    lockedInput: true,
  },
  {
    step: 3,
    totalSteps: 4,
    title: '\u6700\u540e\u786e\u8ba4\u201c\u4fe1\u7bb1\u7a7a\u4e86\u201d\u610f\u5473\u7740\u4ec0\u4e48\u3002',
    description: '\u7b2c\u4e09\u6b65\u786e\u8ba4\u90a3\u4e2a\u4eba\u5df2\u7ecf\u56de\u6765\u8fc7\u3002',
    suggestion: {
      label: '\u4fe1\u7bb1\u7a7a\u4e86\u8bf4\u660e\u5ba4\u53cb\u56de\u6765\u8fc7\u5417\uff1f',
      mode: 'question',
      note: '\u8fd9\u4e00\u6b65\u7ed3\u675f\u540e\u4e09\u5c42\u7ebf\u7d22\u4f1a\u5168\u90e8\u63ed\u5f00\u3002',
    },
    lockedInput: true,
  },
  {
    step: 4,
    totalSteps: 4,
    title: '\u73b0\u5728\u76f4\u63a5\u7ed9\u51fa\u6b63\u786e\u7b54\u6848\u3002',
    description: '\u6700\u540e\u4e00\u6b65\u70b9\u4e00\u4e0b\u5c31\u4f1a\u81ea\u52a8\u63d0\u4ea4\u6b63\u786e\u63a8\u7406\u3002',
    suggestion: {
      label: '\u6211\u731c\u662f\u5ba4\u53cb\u56de\u6765\u628a\u4fe1\u62ff\u8d70\u4e86\u3002',
      mode: 'guess',
      note: '\u63d0\u4ea4\u540e\u4f1a\u81ea\u52a8\u8df3\u8f6c\u5230\u7ed3\u7b97\u9875\u3002',
    },
    lockedInput: true,
  },
]

const difficultyMeta: Record<
  Difficulty,
  {
    label: string
    soup: string
    stripClassName: string
  }
> = {
  easy: {
    label: '\u5165\u95e8',
    soup: '\u5fae\u5149',
    stripClassName: 'bg-[linear-gradient(90deg,#8ebfb6,#dff2ec)]',
  },
  medium: {
    label: '\u6807\u51c6',
    soup: '\u8ff7\u96fe',
    stripClassName: 'bg-[linear-gradient(90deg,#c98869,#f2cfbf)]',
  },
  hard: {
    label: '\u8fdb\u9636',
    soup: '\u6697\u5f71',
    stripClassName: 'bg-[linear-gradient(90deg,#7e6a96,#c1b5d8)]',
  },
}


function getTutorialPlan(messages: ChatMessage[]) {
  const userTurnCount = messages.filter((message) => message.role === 'user').length
  const stepIndex = Math.min(userTurnCount, tutorialFlow.length - 1)

  return tutorialFlow[stepIndex]
}

function buildHintSlots(totalHintLevels: number, unlockedHints: string[]) {
  return Array.from({ length: totalHintLevels }, (_, index) => unlockedHints[index] ?? null)
}


function GameScreen({ caseId }: GameScreenProps) {
  const navigate = useNavigate()
  const isDesktopLayout = useIsDesktopLayout()
  const [searchParams] = useSearchParams()
  const story = getStoryByCaseId(caseId)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [surface, setSurface] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('easy')
  const [inputMode, setInputMode] = useState<InputMode>('inference')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [hintLevel, setHintLevel] = useState(0)
  const [stallCount, setStallCount] = useState(0)
  const [gameStatus, setGameStatus] = useState<GameStatus>('playing')
  const [totalHintLevels, setTotalHintLevels] = useState(0)
  const [unlockedHints, setUnlockedHints] = useState<string[]>([])
  const [highlightedHintIndex, setHighlightedHintIndex] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isBootstrapping, setIsBootstrapping] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [revealConfirming, setRevealConfirming] = useState(false)
  const [isMobileCluePanelOpen, setIsMobileCluePanelOpen] = useState(false)

  const isTutorialCase = caseId === GUIDE_CASE_ID && searchParams.get('guide') === '1'
  const shouldForceRestart = searchParams.get('restart') === '1'
  const guidePlan = isTutorialCase && gameStatus === 'playing' ? getTutorialPlan(messages) : null
  const currentDifficultyMeta = difficultyMeta[difficulty]
  const mobileGuideFocus =
    isDesktopLayout && isTutorialCase && highlightedHintIndex !== null ? 'clue' : 'suggestion'

  function applySessionSnapshot(
    snapshot: GameSessionSnapshot,
    options?: {
      nextInputMode?: InputMode
      nextStallCount?: number
    },
  ) {
    setSessionId(snapshot.sessionId)
    setTitle(snapshot.title)
    setSurface(snapshot.surface)
    setDifficulty(snapshot.difficulty)
    setMessages(snapshot.messages)
    setHintLevel(snapshot.hintLevel)
    setGameStatus(snapshot.gameStatus)
    setTotalHintLevels(snapshot.totalHintLevels)
    setUnlockedHints(snapshot.unlockedHints)
    setHighlightedHintIndex(null)
    setInputMode(options?.nextInputMode ?? 'inference')
    setStallCount(options?.nextStallCount ?? 0)
  }

  useEffect(() => {
    if (!story) {
      return
    }

    let cancelled = false
    const restoredGame = shouldForceRestart ? null : loadActiveGame(caseId)

    async function hydrateSession() {
      setIsBootstrapping(true)
      setErrorMessage(null)
      setRevealConfirming(false)
      setIsMobileCluePanelOpen(false)
      setIsLoading(false)

      try {
        const snapshot = restoredGame?.sessionId
          ? await fetchGameSession(restoredGame.sessionId)
          : await startGame(caseId)

        if (cancelled) {
          return
        }

        applySessionSnapshot(snapshot, {
          nextInputMode: restoredGame?.inputMode ?? 'inference',
          nextStallCount: restoredGame?.stallCount ?? 0,
        })
      } catch (error) {
        if (cancelled) {
          return
        }

        if (restoredGame?.sessionId) {
          try {
            const snapshot = await startGame(caseId)

            if (cancelled) {
              return
            }

            applySessionSnapshot(snapshot)
          } catch (fallbackError) {
            setErrorMessage(
              fallbackError instanceof Error
                ? fallbackError.message
                : '\u5bf9\u5c40\u521d\u59cb\u5316\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002',
            )
          }
        } else {
          setErrorMessage(error instanceof Error ? error.message : '\u5bf9\u5c40\u521d\u59cb\u5316\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002')
        }
      } finally {
        if (!cancelled) {
          setIsBootstrapping(false)
        }
      }
    }

    void hydrateSession()

    return () => {
      cancelled = true
    }
  }, [caseId, shouldForceRestart, story])

  useEffect(() => {
    if (!story || !sessionId || isBootstrapping) {
      return
    }

    if (gameStatus === 'revealed') {
      clearActiveGame()
      return
    }

    saveActiveGame({
      caseId: story.caseId,
      sessionId,
      chatMessages: messages,
      hintLevel,
      stallCount,
      gameStatus,
      inputMode,
      totalHintLevels,
      unlockedHints,
    })
  }, [
    story,
    sessionId,
    messages,
    hintLevel,
    stallCount,
    gameStatus,
    inputMode,
    totalHintLevels,
    unlockedHints,
    isBootstrapping,
  ])

  useEffect(() => {
    if (!story) {
      return
    }

    trackEvent('page_view', {
      pageName: 'game',
      caseId: story.caseId,
    })
    trackEvent('game_start', {
      caseId: story.caseId,
      difficulty: story.difficulty,
      source: isTutorialCase ? 'guide' : 'direct',
    })
  }, [isTutorialCase, story])

  if (!story) {
    return (
      <div className="min-h-screen bg-[#221914] px-4 py-6 text-[#f5e6c8] sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl rounded-[32px] border border-[#8d6a45] bg-[linear-gradient(180deg,#2b2019_0%,#211813_100%)] px-6 py-8 shadow-[0_24px_80px_rgba(0,0,0,0.28)]">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#c7a26e]">
            Case Missing
          </p>
          <h1 className="mt-3 font-display text-4xl text-[#fff4db]">{'\u5bf9\u5c40\u9875\u9762'}</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-[#e2cfab]">
            {'\u6ca1\u6709\u627e\u5230 caseId \u4e3a '}{caseId}{' \u7684\u9898\u76ee\uff0c\u8bf7\u8fd4\u56de\u9996\u9875\u91cd\u65b0\u9009\u62e9\u4e00\u9053\u9898\u3002'}</p>
          <Link
            className="mt-6 inline-flex rounded-full border border-[#d7b86a] bg-[#f0c36a] px-5 py-3 text-sm font-semibold text-[#35271c] transition hover:-translate-y-0.5"
            to="/"
          >
            {'\u8fd4\u56de\u9996\u9875'}
          </Link>
        </div>
      </div>
    )
  }

  const currentStory = story

  async function finishGame(
    nextStatus: GameStatus,
    nextMessages: ChatMessage[],
    nextHintLevel: number,
    nextUnlockedHints: string[],
    solution?: string,
  ) {
    saveResultSession({
      caseId: currentStory.caseId,
      sessionId,
      chatMessages: nextMessages,
      hintLevel: nextHintLevel,
      stallCount,
      gameStatus: nextStatus,
      inputMode,
      totalHintLevels,
      unlockedHints: nextUnlockedHints,
      solution,
    })
    clearActiveGame()

    if (isTutorialCase) {
      setGuideCompleted(true)
    }

    setGameStatus(nextStatus)
    trackEvent('game_end', {
      sessionId,
      caseId: currentStory.caseId,
      result: nextStatus,
      questionCount: nextMessages.filter((message) => message.role === 'user').length,
      hintUsed: nextHintLevel,
    })
    navigate(`/result/${currentStory.caseId}`)
  }

  async function runGameAction(action: GameAction, content: string) {
    if (!sessionId) {
      return
    }

    setMessages((currentMessages) => [...currentMessages, createOptimisticUserMessage(content, action)])
    setIsLoading(true)
    setErrorMessage(null)
    setRevealConfirming(false)

    try {
      const result = await sendGameMessage(sessionId, content, action)
      const didAdvance =
        result.progress === 'advance' ||
        result.gameStatus === 'solved' ||
        result.hintLevel > hintLevel
      const nextStallCount = didAdvance ? 0 : stallCount + 1
      const shouldSuggestHint =
        !isTutorialCase && !didAdvance && action !== 'hint_request' && nextStallCount >= 5
      const nextMessages = shouldSuggestHint
        ? [...result.messages, createGuideMessage('\u8fd9\u51e0\u8f6e\u63a8\u8fdb\u4e0d\u5927\uff0c\u9700\u8981\u7684\u8bdd\u6211\u53ef\u4ee5\u7ed9\u4f60\u4e00\u70b9\u63d0\u793a\u3002')]
        : result.messages
      const nextHighlightedHintIndex =
        isTutorialCase && result.hintLevel > hintLevel ? result.hintLevel - 1 : null

      setMessages(nextMessages)
      setHintLevel(result.hintLevel)
      setUnlockedHints(result.unlockedHints)
      setHighlightedHintIndex(nextHighlightedHintIndex)
      setGameStatus(result.gameStatus)
      setStallCount(shouldSuggestHint ? 0 : nextStallCount)

      if (result.gameStatus === 'solved') {
        let solution: string | undefined

        try {
          const snapshot = await fetchGameSession(sessionId)
          solution = snapshot.solution
          setUnlockedHints(snapshot.unlockedHints)
          setHintLevel(snapshot.hintLevel)
        } catch {
          solution = undefined
        }

        await finishGame('solved', nextMessages, result.hintLevel, result.unlockedHints, solution)
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '\u51fa\u4e86\u4e00\u70b9\u95ee\u9898\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002')
    } finally {
      setIsLoading(false)
    }
  }

  function handleSend(content: string) {
    if (isTutorialCase) {
      return
    }

    setInputMode('inference')
    trackEvent('message_send', {
      sessionId,
      caseId: currentStory.caseId,
      messageType: 'inference',
      messageLength: content.length,
    })
    void runGameAction('inference', content)
  }

  function handleHintRequest() {
    trackEvent('hint_used', {
      sessionId,
      caseId: currentStory.caseId,
      hintLevel: Math.min(hintLevel + 1, totalHintLevels),
    })
    void runGameAction('hint_request', '')
  }

  function handleGuideSuggestion(suggestion: GuideSuggestion) {
    setHighlightedHintIndex(null)
    setInputMode(suggestion.mode)
    trackEvent('message_send', {
      sessionId,
      caseId: currentStory.caseId,
      messageType: suggestion.mode,
      messageLength: suggestion.label.length,
    })
    void runGameAction(suggestion.mode === 'guess' ? 'guess' : 'question', suggestion.label)
  }

  function handleReveal() {
    setRevealConfirming(true)
    setErrorMessage(null)
  }

  async function handleRevealConfirm() {
    if (!sessionId) {
      return
    }

    setIsLoading(true)

    try {
      const result = await revealGame(sessionId)
      await finishGame('revealed', messages, hintLevel, unlockedHints, result.solution)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '\u516c\u5e03\u7b54\u6848\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u518d\u8bd5\u3002')
    } finally {
      setIsLoading(false)
      setRevealConfirming(false)
    }
  }

  function handleRevealCancel() {
    setRevealConfirming(false)
  }

  if (isBootstrapping) {
    return (
      <div className="h-[100dvh] overflow-hidden bg-[#21160f] px-3 py-3 text-[#f5e6c8] sm:px-4 sm:py-4 lg:h-screen lg:px-5 lg:py-4">
        <div className="mx-auto flex h-full max-w-[1420px]">
          <div className={`flex h-full flex-1 items-center justify-center p-3 sm:p-4 ${mysteryTheme.deskShell}`}>
            <p className="text-sm tracking-[0.18em] text-[#c7a26e]">{'\u6b63\u5728\u6574\u7406\u6848\u5377...'}</p>
          </div>
        </div>
      </div>
    )
  }

  const progressPercent = totalHintLevels === 0 ? 0 : Math.round((hintLevel / totalHintLevels) * 100)
  const progressFillWidth = progressPercent === 0 ? '18px' : `${progressPercent}%`
  const hintSlots = buildHintSlots(totalHintLevels, unlockedHints)
  const mobileClueProgressText = `线索 ${hintLevel}/${totalHintLevels}`
  const layoutClassName = isDesktopLayout
    ? 'relative grid h-full min-h-0 w-full flex-1 gap-4 lg:grid-cols-[430px_minmax(0,1fr)] lg:gap-4'
    : 'relative flex h-full min-h-0 w-full flex-col gap-3'
  const asideClassName = isDesktopLayout
    ? 'grid min-h-0 gap-4 lg:h-full lg:grid-rows-[minmax(0,0.84fr)_minmax(0,1.16fr)]'
    : 'grid shrink-0 gap-3'
  const casePaperClassName = isDesktopLayout
    ? `flex min-h-0 flex-col px-4 py-4 sm:px-5 sm:py-5 ${mysteryTheme.deskPaperStrong}`
    : `flex shrink-0 flex-col px-3 py-3 ${mysteryTheme.deskPaperStrong}`
  const caseInnerClassName = isDesktopLayout
    ? 'flex h-full flex-col px-4 py-4 text-ink sm:px-5 sm:py-5'
    : 'flex h-full flex-col px-3 py-3 text-ink'
  const cluePaperClassName = isDesktopLayout
    ? `flex min-h-0 flex-col px-4 py-4 sm:px-5 sm:py-5 ${mysteryTheme.deskPaper}`
    : `flex shrink-0 flex-col px-3 py-3 ${mysteryTheme.deskPaper}`
  const clueInnerClassName = isDesktopLayout
    ? 'flex min-h-0 flex-1 flex-col px-4 py-4 text-ink sm:px-5 sm:py-5'
    : 'flex min-h-0 flex-1 flex-col px-3 py-3 text-ink'
  const clueListClassName = isDesktopLayout
    ? 'mt-4 space-y-3'
    : 'mt-3 grid grid-flow-col auto-cols-[minmax(8.75rem,1fr)] gap-2 overflow-x-auto pb-1'
  const clueItemClassName = isDesktopLayout
    ? `flex gap-3 ${mysteryTheme.deskClueStrip}`
    : `flex min-w-0 gap-2 ${mysteryTheme.deskClueStrip}`
  const mobileDifficultyLabel = `${currentDifficultyMeta.soup} · ${currentDifficultyMeta.label}`
  const mobileSurfaceTextClassName =
    surface.length > 88
      ? 'text-[13px] leading-[1.35rem]'
      : surface.length > 52
        ? 'text-sm leading-6'
        : 'text-[1.02rem] leading-7'
  const mobileCaseIntro = (
    <div className="flex flex-col gap-3 text-ink" data-testid="game-mobile-dossier">
      <div className="flex items-center justify-between gap-3">
        <Link className={`${mysteryTheme.returnHallButton} px-3 py-1.5 text-xs`} to="/">
          返回大厅
        </Link>
        <p className="text-sm font-semibold tracking-[0.08em] text-[#8c6321]">卷宗摘录</p>
      </div>

      <div className="flex items-start justify-between gap-3">
        <h1 className="min-w-0 flex-1 text-[1.28rem] font-semibold leading-7 text-ink">{title}</h1>
        <span className={`${mysteryTheme.deskTag} shrink-0`} data-testid="game-difficulty-tag">
          {mobileDifficultyLabel}
        </span>
      </div>

      <div className="border-t border-[#dcc29b] pt-3">
        <p className={`text-ink/88 ${mobileSurfaceTextClassName}`}>{surface}</p>
      </div>
    </div>
  )
  const mobileFooterActions = (
    <div className="flex items-center justify-center gap-2.5" data-testid="game-mobile-actions">
      <button
        className={`${mysteryTheme.deskAction} w-[8rem] px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50`}
        disabled={isLoading || !sessionId}
        onClick={handleHintRequest}
        type="button"
      >
        给提示
      </button>
      <button
        className={`${mysteryTheme.deskAction} w-[8rem] px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50`}
        disabled={isLoading || !sessionId}
        onClick={handleReveal}
        type="button"
      >
        公布答案
      </button>
    </div>
  )
  const mobileClueHeaderButton = (
    <button
      aria-expanded={isMobileCluePanelOpen}
      aria-label={mobileClueProgressText}
      className={`${mysteryTheme.returnHallButton} min-w-[96px] px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50`}
      data-testid="mobile-clue-toggle"
      disabled={totalHintLevels === 0}
      onClick={() => setIsMobileCluePanelOpen((current) => !current)}
      type="button"
    >
      {mobileClueProgressText}
    </button>
  )
  const mobileCluePanel = isMobileCluePanelOpen ? (
    <section
      className="rounded-[18px] border border-[#d8bd91] bg-[repeating-linear-gradient(0deg,rgba(134,105,68,0.03)_0px,rgba(134,105,68,0.03)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(252,246,232,0.98),rgba(244,231,200,0.96))] px-3 py-3 text-ink shadow-[0_6px_14px_rgba(66,40,23,0.08)]"
      data-testid="mobile-clue-panel"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#8c6321]">线索详情</p>
        <span className={mysteryTheme.compactPill}>{mobileClueProgressText}</span>
      </div>
      <div className="mt-3 space-y-2">
        {hintSlots.map((hint, index) => (
          <article
            className="flex gap-2 rounded-[14px] border border-[#dcc5a0] bg-[rgba(255,250,240,0.88)] px-3 py-2.5"
            key={`mobile-hint-slot-${index + 1}`}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#d4b383] bg-[rgba(249,237,210,0.9)] text-xs font-semibold text-[#8c6321]">
              {index + 1}
            </div>
            <p className="text-sm leading-6 text-ink/88">{hint ?? '？？？ 未知'}</p>
          </article>
        ))}
      </div>
    </section>
  ) : null

  return (
    <div className="h-[100dvh] overflow-hidden bg-[#21160f] px-3 py-3 text-[#f5e6c8] sm:px-4 sm:py-4 lg:h-screen lg:px-5 lg:py-4">
      <div className={`mx-auto flex h-full w-full ${isDesktopLayout ? 'max-w-[1420px]' : 'max-w-[430px]'}`}>
        <div
          className={`flex h-full flex-1 flex-col ${isDesktopLayout ? `p-3 sm:p-4 ${mysteryTheme.deskShell}` : ''}`}
          data-mobile-layout="fullscreen"
          data-testid="game-scene"
        >
          <main
            className="flex min-h-0 flex-1 overflow-hidden"
            data-scroll-region="internal"
            data-testid="game-main-scroll-region"
          >
            {isDesktopLayout ? (
              <div
                className={layoutClassName}
                data-layout-reference="desk-triad"
                data-testid="game-layout"
              >
              <aside
                className={asideClassName}
                data-testid="game-aside"
              >
                <section
                  className={casePaperClassName}
                  data-testid="game-case-paper"
                >
                  <div className={caseInnerClassName}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold tracking-[0.22em] text-[#8c6321]">{'\u6848\u5377\uff1a\u6c64\u9762'}</p>
                      <span className={mysteryTheme.deskTag} data-testid="game-difficulty-tag">
                        {currentDifficultyMeta.soup}{' \u00b7 '}{currentDifficultyMeta.label}
                      </span>
                    </div>
                    <h2
                      className={`mt-3 font-display leading-[1.1] text-ink ${
                        isDesktopLayout
                          ? 'max-w-[15rem] text-[2.15rem] sm:max-w-[16rem] sm:text-[2.35rem]'
                          : 'max-w-full text-[1.75rem]'
                      }`}
                    >
                      {title}
                    </h2>
                    <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold text-[#8c6321]">{'\u63a8\u7406\u8fdb\u5ea6'}</span>
                      <span className="font-semibold text-ink/72">{progressPercent}%</span>
                    </div>
                    <div
                      className="mt-2 h-3 overflow-hidden rounded-full bg-[#dcc7a4]"
                      data-testid="game-difficulty-strip"
                    >
                      <div
                        className={`h-full min-w-[18px] rounded-full transition-[width] duration-300 ${currentDifficultyMeta.stripClassName}`}
                        data-testid="game-progress-fill"
                        style={{ width: progressFillWidth }}
                      />
                    </div>
                    <p className={`mt-3 text-ink/80 ${isDesktopLayout ? 'text-base leading-8' : 'text-sm leading-6'}`}>
                      {surface}
                    </p>
                  </div>
                </section>

                <section
                  className={cluePaperClassName}
                  data-testid="game-clue-paper"
                >
                  <div className={clueInnerClassName}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className={`${isDesktopLayout ? 'text-[1.85rem]' : 'text-[1.4rem]'} font-semibold leading-none text-ink`}>
                          {'\u7ebf\u7d22\u533a'}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          className={`${mysteryTheme.deskAction} ${isDesktopLayout ? '' : 'px-3 py-2 text-xs'} disabled:cursor-not-allowed disabled:opacity-50`}
                          disabled={isLoading || !sessionId}
                          onClick={handleHintRequest}
                          type="button"
                        >
                          {'\u7ed9\u63d0\u793a'}
                        </button>
                        <button
                          className={`${mysteryTheme.deskAction} ${isDesktopLayout ? '' : 'px-3 py-2 text-xs'} disabled:cursor-not-allowed disabled:opacity-50`}
                          disabled={isLoading || !sessionId}
                          onClick={handleReveal}
                          type="button"
                        >
                          {revealConfirming ? '\u518d\u6b21\u70b9\u51fb\u786e\u8ba4\u516c\u5e03\u7b54\u6848' : '\u516c\u5e03\u7b54\u6848'}
                        </button>
                      </div>
                    </div>

                    <div className={`${isDesktopLayout ? 'mt-4 border-b pb-4' : 'mt-3 border-b pb-3'} border-[#d9c29a]`}>
                      <p className="text-sm font-semibold text-ink">{'\u7ebf\u7d22\u8fdb\u5ea6'}</p>
                      <p className="mt-1 text-sm leading-5 text-ink/75">
                        {'\u5df2\u63a8\u8fdb'} {hintLevel} / {totalHintLevels}
                      </p>
                    </div>

                    <div className={clueListClassName}>
                      {hintSlots.map((hint, index) => (
                        <article
                          className={`${clueItemClassName} ${
                            isTutorialCase && highlightedHintIndex === index
                              ? 'ring-2 ring-[#d4ab63]/80 ring-offset-2 ring-offset-[#f3e6c5] shadow-[0_10px_18px_rgba(120,84,35,0.16)]'
                              : ''
                          }`}
                          data-guide-focus={
                            isTutorialCase && highlightedHintIndex === index ? 'active' : 'idle'
                          }
                          data-testid={`hint-slot-${index + 1}`}
                          key={`hint-slot-${index + 1}`}
                        >
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-[rgba(252,244,227,0.88)] text-sm font-semibold text-[#8c6321] shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                            {index + 1}
                          </div>
                          <div className="min-w-0 pt-0.5">
                            <p className={`${isDesktopLayout ? 'text-base leading-6' : 'text-sm leading-5'} text-ink/88`}>
                              {hint ?? '？？？ 未知'}
                            </p>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </section>
              </aside>

                <div className="flex min-h-0 flex-1" data-testid="game-chat-paper">
                <ChatBox
                  errorMessage={errorMessage}
                  guideFocus={mobileGuideFocus}
                  guidePlan={guidePlan}
                  headerAction={
                    <Link className={`${mysteryTheme.returnHallButton} px-5 py-2.5 text-base`} to="/">
                      {'\u8fd4\u56de\u5927\u5385'}
                    </Link>
                  }
                  inputMode={inputMode}
                  isLoading={isLoading}
                  messages={messages.length === 0 && isTutorialCase ? [createGuideMessage()] : messages}
                  onGuideSuggestion={handleGuideSuggestion}
                  onSend={handleSend}
                />
              </div>
              </div>
            ) : (
              <div
                className="flex h-full min-h-0 flex-col"
                data-layout-reference="mobile-case-thread"
                data-testid="game-layout"
              >
                <div className="flex min-h-0 flex-1" data-mobile-region="thread" data-testid="game-chat-paper">
                  <ChatBox
                    errorMessage={errorMessage}
                    footerTopContent={mobileFooterActions}
                    guideFocus={mobileGuideFocus}
                    guidePlan={guidePlan}
                    headerAction={mobileClueHeaderButton}
                    headerEyebrow="侦探对话"
                    headerTitle=""
                    inputMode={inputMode}
                    isLoading={isLoading}
                    layoutMode="mobile"
                    messages={messages.length === 0 && isTutorialCase ? [createGuideMessage()] : messages}
                    onGuideSuggestion={handleGuideSuggestion}
                    onSend={handleSend}
                    panelContent={mobileCluePanel}
                    topContent={mobileCaseIntro}
                  />
                </div>
              </div>
            )}

              {revealConfirming ? (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-[rgba(33,24,19,0.35)] px-4">
                  <section
                    aria-label={'\u786e\u8ba4\u516c\u5e03\u7b54\u6848'}
                    aria-modal="true"
                    className={`max-h-[min(82dvh,26rem)] w-full max-w-sm overflow-y-auto px-5 py-5 shadow-[0_18px_36px_rgba(0,0,0,0.18)] ${mysteryTheme.deskPaper}`}
                    role="dialog"
                  >
                    <h2 className="font-display text-2xl text-ink">{'\u786e\u8ba4\u516c\u5e03\u7b54\u6848'}</h2>
                    <p className="mt-2 text-sm leading-6 text-ink/80">{'\u516c\u5e03\u540e\u4f1a\u76f4\u63a5\u8df3\u5230\u7ed3\u679c\u9875\u3002'}</p>
                    <div className="mt-5 flex justify-end gap-3">
                      <button
                        className={mysteryTheme.secondaryButton}
                        onClick={handleRevealCancel}
                        type="button"
                      >
                        {'\u53d6\u6d88'}
                      </button>
                      <button
                        className={mysteryTheme.primaryButton}
                        onClick={handleRevealConfirm}
                        type="button"
                      >
                        {'\u786e\u8ba4'}
                      </button>
                    </div>
                  </section>
                </div>
              ) : null}
          </main>
        </div>
      </div>
    </div>
  )
}

function Game() {
  const { caseId = '' } = useParams()

  return <GameScreen key={caseId} caseId={caseId} />
}

export default Game

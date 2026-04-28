import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ComponentProps } from 'react'
import homeDetectivePortrait from '../assets/home-detective-halfbody.png'
import GameCard from '../components/GameCard'
import { GUIDE_CASE_ID, playableStories, stories } from '../data/stories'
import { useIsDesktopLayout } from '../hooks/useIsDesktopLayout'
import { trackEvent } from '../services/analytics'
import { getGuideCompleted, loadActiveGame } from '../services/storage'
import { mysteryTheme } from '../styles/mysteryTheme'
import type { Difficulty } from '../types/game'

type SoupPreview = {
  title: string
  description: string
  difficulty: Difficulty
  accentClassName: string
}

const SOUP_PREVIEWS: SoupPreview[] = [
  {
    title: '微光',
    description: '从细小异样里看见真相的轮廓，适合第一次踏进推理世界的人。',
    difficulty: 'easy',
    accentClassName:
      'border-[#96c4bb] bg-[radial-gradient(circle_at_top_left,rgba(248,252,249,0.96),rgba(230,241,236,0.94)_34%,rgba(183,214,205,0.88)_72%,rgba(126,170,160,0.8)_100%)] text-[#27453f]',
  },
  {
    title: '迷雾',
    description: '线索半明半暗，答案藏在朦胧关联里，适合开始沉进去的时刻。',
    difficulty: 'medium',
    accentClassName:
      'border-[#cb9e88] bg-[radial-gradient(circle_at_top_center,rgba(255,248,243,0.96),rgba(243,228,220,0.92)_30%,rgba(217,181,163,0.82)_66%,rgba(171,126,108,0.74)_100%)] text-[#593022]',
  },
  {
    title: '暗影',
    description: '怀疑会先于答案抵达，真正的解释藏在更深处，也更锋利。',
    difficulty: 'hard',
    accentClassName:
      'border-[#8d7fb0] bg-[radial-gradient(circle_at_top_right,rgba(245,242,251,0.94),rgba(217,209,236,0.88)_24%,rgba(140,127,176,0.82)_60%,rgba(69,58,96,0.92)_100%)] text-[#2e2340]',
  },
]

const SOUP_EYEBROWS: Record<Difficulty, string> = {
  easy: '入门',
  medium: '标准',
  hard: '进阶',
}

const MOBILE_FLOW = ['新手引导', '题单预览', '随机入口', '汤探小贴士'] as const
const HOME_TIPS = [
  '先抓住最不合理的细节，再围绕它持续追问，往往能更快逼近真相。',
  '当回答开始重复时，试着换一个角度提问，而不是把原问题说得更长。',
  '如果已经形成猜想，先验证关键前提，再决定是否正式下结论。',
  '先区分“事实”与“猜测”，很多卡住的局面都是因为把两者混在了一起。',
  '当你想直接揭晓时，先回头看一眼异常点，往往还差最后一个关键问题。',
  '提示最适合用来校正方向，不适合代替推理；先自己收束范围，再决定是否求助。',
] as const
const HOME_TIP_SWITCH_INTERVAL = 6000
const HOME_TIP_FADE_DURATION = 280
const COMPACT_MOBILE_QUERY = '(max-width: 390px)'
const START_CASE_ID =
  playableStories.find((story) => story.difficulty === 'easy')?.caseId ??
  GUIDE_CASE_ID

type HomeTipMessageProps = {
  initialTipIndex: number
}

function HomeTipMessage({ initialTipIndex }: HomeTipMessageProps) {
  const [tipIndex, setTipIndex] = useState(initialTipIndex)
  const [tipVisible, setTipVisible] = useState(true)
  const rotatingTip = HOME_TIPS[tipIndex]

  useEffect(() => {
    const fadeOutId = window.setTimeout(() => {
      setTipVisible(false)
    }, HOME_TIP_SWITCH_INTERVAL - HOME_TIP_FADE_DURATION)

    const switchId = window.setTimeout(() => {
      setTipIndex((current) => (current + 1) % HOME_TIPS.length)
      setTipVisible(true)
    }, HOME_TIP_SWITCH_INTERVAL)

    return () => {
      window.clearTimeout(fadeOutId)
      window.clearTimeout(switchId)
    }
  }, [tipIndex])

  return (
    <p
      key={rotatingTip}
      className={`mt-1.5 text-sm leading-7 text-[#614b39] transition-all duration-300 sm:text-[0.95rem] ${
        tipVisible ? 'translate-y-0 opacity-100' : 'translate-y-[2px] opacity-0'
      }`}
    >
      {rotatingTip}
    </p>
  )
}

function getCompactMobileMatch() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }

  return window.matchMedia(COMPACT_MOBILE_QUERY).matches
}

function Home() {
  const navigate = useNavigate()
  const isDesktopLayout = useIsDesktopLayout()
  const [isCompactMobile, setIsCompactMobile] = useState(getCompactMobileMatch)
  const activeGame = loadActiveGame()
  const guideCompleted = getGuideCompleted()
  const activeStory = activeGame ? stories.find((story) => story.caseId === activeGame.caseId) : null
  const shouldShowContinue = Boolean(activeGame && activeStory && activeGame.gameStatus === 'playing')
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty | null>(null)
  const [resumePromptCaseId, setResumePromptCaseId] = useState<string | null>(null)

  const activePreview = useMemo(
    () => SOUP_PREVIEWS.find((preview) => preview.difficulty === selectedDifficulty) ?? null,
    [selectedDifficulty],
  )
  const modalStories = useMemo(
    () => playableStories.filter((story) => story.difficulty === selectedDifficulty),
    [selectedDifficulty],
  )
  const resumePromptStory = useMemo(
    () => (resumePromptCaseId ? stories.find((story) => story.caseId === resumePromptCaseId) ?? null : null),
    [resumePromptCaseId],
  )
  const initialTipIndex = useMemo(() => {
    const seed =
      (activeGame?.chatMessages.length ?? 0) +
      (activeGame?.hintLevel ?? 0) +
      (activeGame?.stallCount ?? 0)

    return seed % HOME_TIPS.length
  }, [activeGame])

  const actionCardBaseClassName =
    'min-h-[2.9rem] rounded-[12px] px-2.5 py-2 text-left shadow-[0_8px_18px_rgba(82,53,30,0.06)] transition hover:-translate-y-px sm:min-h-[4.1rem] sm:px-5 sm:py-3'
  const guideCardClassName = `${actionCardBaseClassName} border border-[#d4b27b] bg-[linear-gradient(180deg,rgba(255,252,246,0.98),rgba(247,238,222,0.94))] text-[#4a3220]`
  const startCardClassName = `${actionCardBaseClassName} ${
    guideCompleted
      ? 'border border-[#d8c3a1] bg-[repeating-linear-gradient(0deg,rgba(125,89,44,0.02)_0px,rgba(125,89,44,0.02)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,253,248,0.94),rgba(248,239,223,0.92))] text-[#4d3928]'
      : 'border border-[#ca9a4f] bg-[repeating-linear-gradient(0deg,rgba(125,89,44,0.02)_0px,rgba(125,89,44,0.02)_1px,transparent_1px,transparent_9px),radial-gradient(circle_at_top,rgba(255,255,255,0.24),transparent_58%),linear-gradient(180deg,#f0c86b,#e3b154)] text-[#3a291c]'
  }`
  const continueCardClassName = `${actionCardBaseClassName} border border-[#d4b27b] bg-[linear-gradient(180deg,rgba(255,252,246,0.98),rgba(247,238,222,0.94))] text-[#4a3220]`
  const desktopStartCardClassName = shouldShowContinue && isDesktopLayout ? continueCardClassName : startCardClassName
  const desktopContinueCardClassName = shouldShowContinue && isDesktopLayout ? startCardClassName : continueCardClassName

  function handleRandomStory() {
    const randomIndex = Math.floor(Math.random() * playableStories.length)
    navigate(`/game/${playableStories[randomIndex].caseId}`)
  }

  function openSoupModal(difficulty: Difficulty) {
    setSelectedDifficulty(difficulty)
  }

  function closeSoupModal() {
    setSelectedDifficulty(null)
    setResumePromptCaseId(null)
  }

  function closeResumePrompt() {
    setResumePromptCaseId(null)
  }

  function handleStoryCardClickCapture(
    event: Parameters<NonNullable<ComponentProps<'div'>['onClickCapture']>>[0],
  ) {
    if (!shouldShowContinue || !activeGame) {
      return
    }

    if (!(event.target instanceof Element)) {
      return
    }

    const storyLink = event.target.closest('a[href^="/game/"]')

    if (!storyLink) {
      return
    }

    const href = storyLink.getAttribute('href')

    if (!href) {
      return
    }

    const clickedCaseId = href.replace(/^\/game\//, '').split('?')[0]

    if (clickedCaseId !== activeGame.caseId) {
      return
    }

    event.preventDefault()
    setResumePromptCaseId(clickedCaseId)
  }

  function continueActiveGame() {
    if (!resumePromptCaseId) {
      return
    }

    closeSoupModal()
    navigate(`/game/${resumePromptCaseId}`)
  }

  function restartFromCardSelection() {
    if (!resumePromptCaseId) {
      return
    }

    closeSoupModal()
    navigate(`/game/${resumePromptCaseId}?restart=1`)
  }

  useEffect(() => {
    trackEvent('page_view', {
      pageName: 'home',
    })
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }

    const mediaQueryList = window.matchMedia(COMPACT_MOBILE_QUERY)
    const handleChange = (event: MediaQueryListEvent) => {
      setIsCompactMobile(event.matches)
    }

    if (typeof mediaQueryList.addEventListener === 'function') {
      mediaQueryList.addEventListener('change', handleChange)

      return () => {
        mediaQueryList.removeEventListener('change', handleChange)
      }
    }

    mediaQueryList.addListener(handleChange)

    return () => {
      mediaQueryList.removeListener(handleChange)
    }
  }, [])

  useEffect(() => {
    if (!selectedDifficulty) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (resumePromptCaseId) {
          setResumePromptCaseId(null)
          return
        }

        setSelectedDifficulty(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [resumePromptCaseId, selectedDifficulty])

  const isCompactMobileLayout = !isDesktopLayout && isCompactMobile

  return (
    <div
      className={`fixed inset-0 flex min-h-[100dvh] flex-col overflow-hidden bg-[#21160f] text-[#f5e6c8] ${
        isDesktopLayout ? 'px-4 py-4 sm:px-6 lg:relative lg:h-screen lg:px-8 lg:py-3' : 'px-3 py-3'
      }`}
      data-desktop-scroll="adaptive"
      data-mobile-layout="fullscreen"
      data-testid="home-root"
    >
      <div className={`mx-auto flex min-h-0 w-full flex-1 ${isDesktopLayout ? 'max-w-[1360px] lg:h-[calc(100vh-1.5rem)]' : 'max-w-[430px]'}`}>
        <div
          className={`flex min-h-0 flex-1 flex-col overflow-hidden ${
            isDesktopLayout
              ? `p-3 sm:p-4 lg:flex lg:h-full lg:flex-col ${mysteryTheme.deskShell}`
              : ''
          }`}
        >
          {isDesktopLayout ? (
            <header className="shrink-0 border-b border-[#8d6a45]/75 px-4 py-3 sm:px-6 lg:py-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-[14px] border border-[#d6b16a] bg-[linear-gradient(180deg,#4e3b2a,#2d221b)] text-lg font-semibold text-[#f6dfaa] shadow-[0_6px_18px_rgba(0,0,0,0.18)]">
                  汤
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[#c7a26e]">
                    WARM MYSTERY
                  </p>
                  <h1 className="mt-1 font-display text-3xl text-[#f6ead1] sm:text-4xl">
                    AI 海龟汤
                  </h1>
                </div>
              </div>
            </div>
          </header>
          ) : null}

          <main className={`min-h-0 flex-1 overflow-hidden ${isDesktopLayout ? 'px-2 py-3 sm:px-4 sm:py-5 lg:flex-1 lg:px-3 lg:py-2' : 'p-0'}`}>
            {isDesktopLayout ? (
              <div
                className="grid h-full min-h-0 grid-rows-[minmax(0,0.92fr)_minmax(0,1.8fr)] gap-3 overflow-hidden sm:grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-2"
                data-layout-reference="desk-papers"
                data-testid="home-layout"
              >
                <section
                  className="grid shrink-0 min-h-0 grid-cols-[0.92fr_1.08fr] gap-3 sm:flex sm:flex-col lg:grid lg:grid-cols-[0.76fr_1.24fr] lg:gap-2 lg:items-stretch"
                  data-testid="home-stage-hero"
                >
                <article
                className={`relative overflow-hidden px-3 py-3 sm:px-5 sm:py-5 lg:px-3.5 lg:py-3.5 ${mysteryTheme.deskPaperStrong}`}
                  data-testid="home-mascot-paper"
                >
                  <div className="flex h-full min-h-0 flex-col justify-between px-2 py-2 text-[#37281d] sm:px-5 sm:py-5 lg:px-4 lg:py-4">
                    <div
                      className="flex flex-1 items-center justify-center"
                      data-testid="home-hero-portrait-wrap"
                    >
                      <div className="-mb-[3px] flex w-full max-w-[6.4rem] items-end justify-center sm:max-w-[17.3rem] lg:max-w-[15.05rem]">
                        <img
                          alt="首页探长半身像"
                          className="h-[6.4rem] w-full object-contain object-[center_top] drop-shadow-[0_16px_24px_rgba(64,40,21,0.14)] sm:h-[17.85rem] lg:h-[16.75rem]"
                          data-testid="home-hero-portrait"
                          src={homeDetectivePortrait}
                        />
                      </div>
                    </div>
                    <div className="mt-0 w-full border-t border-[#dbc39c] pt-1.5 text-left text-[#37281d] sm:pt-4 lg:pt-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7c5e41] sm:text-xs sm:tracking-[0.24em]">
                        汤探留言
                      </p>
                      <p className="mt-1 text-[13px] font-semibold leading-4.5 sm:mt-3 sm:text-xl sm:leading-8 lg:mt-2.5 lg:text-[1.18rem] lg:leading-6">
                        “向我提问揭开真相！”
                      </p>
                      <p className="mt-1 hidden text-[12px] leading-[1.125rem] text-[#5b4635] sm:block sm:mt-3 sm:text-sm sm:leading-7 lg:mt-2.5 lg:leading-6">
                        从一张案卷开始，把零散线索重新拼回一个完整故事。
                      </p>
                    </div>
                  </div>
                </article>

                <article
                  className={`overflow-hidden px-3 py-3 sm:px-5 sm:py-5 lg:px-3.5 lg:py-3.5 ${mysteryTheme.deskPaper}`}
                  data-testid="home-action-paper"
                >
                  <div className="flex h-full min-h-0 flex-col px-2 py-2 text-ink sm:px-5 sm:py-6 lg:px-4 lg:py-3.5">
                    <div className="min-h-0">
                      <p className={`${mysteryTheme.deskTag} px-2 py-0.5 text-[10px] tracking-[0.1em] sm:px-3 sm:py-1 sm:text-xs sm:tracking-[0.14em]`}>温暖悬疑 · 手绘侦探</p>
                      <h2 className="mt-1.5 font-display text-[1.12rem] leading-tight text-ink sm:mt-4 sm:text-[3rem] lg:mt-3 lg:text-[2.15rem]">
                        欢迎来到推理世界！
                      </h2>
                      <p className="mt-1.5 hidden max-w-[42rem] border-t border-[#dcc6a0] pt-2 text-[12px] leading-[1.125rem] text-ink/78 sm:block sm:mt-3 sm:pt-4 sm:text-lg sm:leading-8 lg:mt-2.5 lg:text-[0.98rem] lg:leading-7">
                        在这里，问题比答案更重要。你将跟随汤探拆解异样、追问细节，把零散线索还原成一个完整而出人意料的真相。
                      </p>

                      <div
                        className={`mt-2.5 grid gap-2 sm:max-w-[44rem] ${shouldShowContinue && activeStory ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-2'} lg:mt-4`}
                        data-testid="home-action-cta-row"
                      >
                        <Link
                          className={guideCardClassName}
                          to={`/game/${GUIDE_CASE_ID}?guide=1`}
                        >
                          <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-[#8c6321]">
                            推荐路径
                          </span>
                          <span className="mt-1 block text-[0.98rem] font-semibold leading-none text-[#442c1b] sm:mt-1.5 sm:font-display sm:text-[1.65rem]">
                            新手引导
                          </span>
                        </Link>
                        <Link
                          aria-label="开始推理（推荐入门题）"
                          className={desktopStartCardClassName}
                          to={`/game/${START_CASE_ID}`}
                        >
                          <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-[#7a4a14]">
                            立即开始
                          </span>
                          <span className="mt-1 block text-[0.98rem] font-semibold leading-none text-[#4b311b] sm:mt-1.5 sm:font-display sm:text-[1.65rem]">
                            开始推理
                          </span>
                        </Link>

                        {shouldShowContinue && activeStory ? (
                          <Link
                            aria-label="继续上次进度"
                            className={desktopContinueCardClassName}
                            data-testid="home-continue-card"
                            to={`/game/${activeStory.caseId}`}
                          >
                            <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-[#8c6321]">
                              继续上次进度
                            </span>
                            <span className="mt-1 block text-[0.88rem] font-semibold leading-none text-[#442c1b] sm:mt-1.5 sm:font-display sm:text-[1.32rem]">
                              {activeStory.title}
                            </span>
                          </Link>
                        ) : null}
                      </div>

                      <div className="mt-3 hidden flex-wrap gap-2 sm:flex lg:hidden">
                        {MOBILE_FLOW.map((item) => (
                          <span className={mysteryTheme.compactPill} key={item}>
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>

                    <section
                      className="mt-4 hidden border-t border-[#dcc6a0] pt-3 sm:block lg:mt-5 lg:pt-4"
                      data-testid="home-action-tip-strip"
                    >
                      <div className="rounded-[12px] border border-[#e6d0ab]/85 bg-[rgba(255,251,245,0.58)] px-4 py-3">
                        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#8c6321]">推理小技巧</p>
                        <HomeTipMessage key={initialTipIndex} initialTipIndex={initialTipIndex} />
                      </div>
                    </section>
                  </div>
                </article>
              </section>

              <section
                className={`min-h-0 overflow-hidden px-3 py-3 sm:px-5 sm:py-5 lg:px-4 lg:py-4 ${mysteryTheme.deskPaper}`}
                data-testid="home-soup-paper"
              >
                <div
                  className="flex h-full min-h-0 flex-col overflow-hidden px-4 py-4 text-ink sm:px-5 sm:py-5 lg:px-4 lg:py-4"
                  data-testid="home-soup-preview"
                >
                  <div className="flex flex-col gap-3 border-b border-[#dcc6a0] pb-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#8c6321]">
                        纸签题单
                      </p>
                      <h2 className="mt-2 font-display text-[1.72rem] text-ink sm:text-3xl">精选题单</h2>
                    </div>
                    <button
                      className={`${mysteryTheme.secondaryButton} px-3 py-1.5 text-[#6a4423] sm:px-4 sm:py-2`}
                      onClick={handleRandomStory}
                      type="button"
                    >
                      随机来一题
                    </button>
                  </div>

                  <div
                    className="mt-3 min-h-[7.25rem] flex-1 overflow-y-auto pr-1 sm:mt-4 sm:min-h-0 sm:px-4 lg:px-5"
                    data-scroll-region="internal"
                    data-testid="home-soup-list-scroll"
                  >
                    <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
                      {SOUP_PREVIEWS.map((preview) => (
                        <button
                          aria-label={`打开${preview.title}题单`}
                          className={`min-h-[8.25rem] rounded-[12px] border-l-[4px] px-3 py-3 text-left shadow-[0_4px_10px_rgba(66,40,23,0.05)] transition hover:-translate-y-px sm:min-h-[9.5rem] sm:px-4 sm:py-4 lg:px-4 lg:py-4 ${preview.accentClassName}`}
                          key={preview.title}
                          onClick={() => openSoupModal(preview.difficulty)}
                          type="button"
                        >
                          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] opacity-80 sm:text-sm">
                            {SOUP_EYEBROWS[preview.difficulty]}
                          </p>
                          <h3 className="mt-2 text-[1.35rem] font-semibold leading-none sm:text-[1.75rem]">
                            {preview.title}
                          </h3>
                          <p className="mt-2 max-w-[20rem] text-xs leading-5 sm:mt-3 sm:text-sm sm:leading-7">
                            {preview.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <aside
                    className="mt-4 hidden shrink-0 border-l-2 border-[#dcc6a0] bg-[rgba(255,252,245,0.62)] px-4 py-3 sm:block lg:hidden"
                    data-testid="home-mobile-tip"
                  >
                    <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#8c6321]">
                      汤探小贴士
                    </p>
                    <p className="mt-3 text-base leading-7 text-[#35271c]">
                      “海龟汤是一种横向思维推理游戏，向我提问揭开真相吧！”
                    </p>
                  </aside>
                </div>
              </section>
            </div>
            ) : (
              <div
                className="flex h-full min-h-0 flex-col overflow-hidden rounded-[28px] border border-[#d4b07c] bg-[linear-gradient(180deg,rgba(247,237,214,0.99),rgba(238,223,190,0.96))] shadow-[0_18px_34px_rgba(0,0,0,0.2)]"
                data-mobile-density={isCompactMobileLayout ? 'compact' : 'regular'}
                data-layout-reference="mobile-single-card"
                data-testid="home-layout"
              >
                <section
                  className={`shrink-0 border-b border-[#d7bf98] px-4 ${
                    isCompactMobileLayout ? 'pt-3 pb-2.5' : 'pt-3.5 pb-3.5'
                  }`}
                  data-testid="home-stage-hero"
                >
                  <div className="flex flex-col items-center text-center text-ink" data-testid="home-mobile-stage">
                    <div
                      className={`flex items-end justify-center ${
                        isCompactMobileLayout ? 'h-[5.35rem]' : 'h-[6.15rem]'
                      }`}
                      data-testid="home-hero-portrait-wrap"
                    >
                      <img
                        alt="首页探长半身像"
                        className="h-full w-auto object-contain object-top drop-shadow-[0_14px_20px_rgba(64,40,21,0.14)]"
                        data-testid="home-hero-portrait"
                        src={homeDetectivePortrait}
                      />
                    </div>
                    <p
                      className={`${mysteryTheme.deskTag} px-2.5 py-0.5 text-[9px] tracking-[0.12em] ${
                        isCompactMobileLayout ? 'mt-1.5' : 'mt-2'
                      }`}
                    >
                      温暖悬疑 · 手绘侦探
                    </p>
                    <article className={`w-full ${isCompactMobileLayout ? 'mt-2' : 'mt-2.5'}`} data-testid="home-action-paper">
                      <h1
                        className={`font-display leading-[1.08] text-ink ${
                          isCompactMobileLayout ? 'text-[1.62rem]' : 'text-[1.76rem]'
                        }`}
                      >
                        欢迎来到推理世界
                      </h1>
                      <p className={`text-ink/76 ${isCompactMobileLayout ? 'mt-1.5 text-[12.5px] leading-[1.15rem]' : 'mt-2 text-[13px] leading-5'}`}>
                        AI 主持 · 即问即答 · 随开随玩
                      </p>

                      <div
                        className={`${isCompactMobileLayout ? 'mt-3.5 space-y-2' : 'mt-4 space-y-2.5'}`}
                        data-testid="home-action-cta-row"
                      >
                        {shouldShowContinue && activeStory ? (
                          <div className="grid grid-cols-2 gap-2.5" data-testid="home-action-cta-grid-resume">
                            <Link
                              aria-label="开始推理（推荐入门题）"
                              className={`${mysteryTheme.secondaryButton} flex items-center justify-center px-3 py-2 text-[0.9rem] ${
                                isCompactMobileLayout ? 'min-h-[2.55rem]' : 'min-h-[2.7rem]'
                              }`}
                              data-testid="home-start-card"
                              to={`/game/${START_CASE_ID}`}
                            >
                              开始推理
                            </Link>
                            <Link
                              aria-label="继续上次进度"
                              className={`${guideCompleted ? mysteryTheme.primaryButtonMuted : mysteryTheme.primaryButton} flex items-center justify-center px-3 py-2 text-[0.9rem] ${
                                isCompactMobileLayout ? 'min-h-[2.55rem]' : 'min-h-[2.7rem]'
                              }`}
                              data-testid="home-continue-card"
                              to={`/game/${activeStory.caseId}`}
                            >
                              继续：{activeStory.title}
                            </Link>
                            <Link
                              className={`${mysteryTheme.secondaryButton} flex items-center justify-center px-3 py-2 text-[0.9rem] ${
                                isCompactMobileLayout ? 'min-h-[2.55rem]' : 'min-h-[2.7rem]'
                              }`}
                              to={`/game/${GUIDE_CASE_ID}?guide=1`}
                            >
                              新手引导
                            </Link>
                            <button
                              className={`${mysteryTheme.secondaryButton} px-3 py-2 text-[0.9rem] ${
                                isCompactMobileLayout ? 'min-h-[2.55rem]' : 'min-h-[2.7rem]'
                              }`}
                              onClick={handleRandomStory}
                              type="button"
                            >
                              随机来一题
                            </button>
                          </div>
                        ) : (
                          <>
                            <Link
                              aria-label="开始推理（推荐入门题）"
                              className={`${
                                guideCompleted ? mysteryTheme.primaryButtonMuted : mysteryTheme.primaryButton
                              } flex items-center justify-center px-4 py-2.5 text-[0.95rem] ${
                                isCompactMobileLayout ? 'min-h-[2.8rem]' : 'min-h-[3rem]'
                              }`}
                              data-testid="home-start-card"
                              to={`/game/${START_CASE_ID}`}
                            >
                              开始推理（推荐入门题）
                            </Link>
                            <div className={`grid grid-cols-2 ${isCompactMobileLayout ? 'gap-2' : 'gap-2.5'}`}>
                              <Link
                                className={`${mysteryTheme.secondaryButton} flex items-center justify-center px-3 py-2 text-[0.9rem] ${
                                  isCompactMobileLayout ? 'min-h-[2.55rem]' : 'min-h-[2.7rem]'
                                }`}
                                to={`/game/${GUIDE_CASE_ID}?guide=1`}
                              >
                                新手引导
                              </Link>
                              <button
                                className={`${mysteryTheme.secondaryButton} px-3 py-2 text-[0.9rem] ${
                                  isCompactMobileLayout ? 'min-h-[2.55rem]' : 'min-h-[2.7rem]'
                                }`}
                                onClick={handleRandomStory}
                                type="button"
                              >
                                随机来一题
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      <section
                        className="mt-4 hidden border-t border-[#dcc6a0] pt-3 sm:block"
                        data-testid="home-action-tip-strip"
                      >
                        <div className="rounded-[14px] border border-[#dcc6a0] bg-[rgba(255,250,242,0.66)] px-4 py-3 text-left">
                          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#8c6321]">推理小技巧</p>
                          <HomeTipMessage key={initialTipIndex} initialTipIndex={initialTipIndex} />
                        </div>
                      </section>
                    </article>
                  </div>
                </section>

                <section
                  className={`flex min-h-0 flex-1 flex-col px-4 text-ink ${
                    isCompactMobileLayout ? 'pt-2.5 pb-2.5' : 'pt-3 pb-3.5'
                  }`}
                  data-testid="home-soup-paper"
                >
                  <div className={`shrink-0 border-b border-[#d7bf98] ${isCompactMobileLayout ? 'pb-2' : 'pb-2.5'}`}>
                    <div data-testid="home-soup-preview">
                      <div className="flex items-end justify-between gap-3">
                        <h2
                          className={`font-display leading-none text-ink ${
                            isCompactMobileLayout ? 'text-[1.38rem]' : 'text-[1.46rem]'
                          }`}
                          data-testid="home-soup-mobile-heading"
                        >
                          精选题单
                        </h2>
                        <p
                          className={`font-semibold text-[#8c6321]/80 ${
                            isCompactMobileLayout ? 'text-[10px] tracking-[0.06em] opacity-95' : 'text-[11px] tracking-[0.1em]'
                          }`}
                        >
                          按难度进入
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`result-mobile-scrollbar ${isCompactMobileLayout ? 'mt-2.5 pr-1' : 'mt-3.5 pr-1'} min-h-0 flex-1 overflow-y-auto overflow-x-hidden`}
                    data-scroll-region="internal"
                    data-testid="home-soup-list-scroll"
                  >
                    <div
                      className={`grid min-h-full grid-cols-1 ${isCompactMobileLayout ? 'gap-2' : 'gap-2.5'}`}
                      data-testid="home-soup-mobile-list"
                    >
                      {SOUP_PREVIEWS.map((preview) => (
                        <button
                          aria-label={`打开${preview.title}题单`}
                          className={`flex items-center border-l-[4px] text-left shadow-[0_6px_14px_rgba(66,40,23,0.06)] transition hover:-translate-y-px ${
                            isCompactMobileLayout
                              ? 'min-h-[5.05rem] gap-2.5 rounded-[18px] px-2.5 py-2.5'
                              : 'min-h-[5.75rem] gap-3 rounded-[20px] px-3 py-3'
                          } ${preview.accentClassName}`}
                          data-testid={`home-soup-mobile-card-${preview.difficulty}`}
                          key={preview.title}
                          onClick={() => openSoupModal(preview.difficulty)}
                          type="button"
                        >
                          <div
                            className={`flex shrink-0 flex-col items-center justify-center text-center ${
                              isCompactMobileLayout ? 'w-[4.9rem]' : 'w-[5.5rem]'
                            }`}
                          >
                            <span
                              className={`${mysteryTheme.compactPill} px-2 py-0.5 ${
                                isCompactMobileLayout ? 'text-[8.5px] tracking-[0.08em]' : 'text-[9px] tracking-[0.1em]'
                              }`}
                            >
                              {SOUP_EYEBROWS[preview.difficulty]}
                            </span>
                            <span
                              className={`block font-semibold leading-none tracking-[-0.02em] ${
                                isCompactMobileLayout ? 'mt-1.5 text-[1.38rem]' : 'mt-2 text-[1.52rem]'
                              }`}
                            >
                              {preview.title}
                            </span>
                          </div>
                          <span
                            className={`block flex-1 opacity-90 ${
                              isCompactMobileLayout ? 'pr-0.5 text-[11.5px] leading-[1.38]' : 'pr-1 text-[12.5px] leading-[1.5]'
                            }`}
                          >
                            {preview.description}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <aside
                    className={`${isCompactMobileLayout ? 'mt-2.5 pt-2.5' : 'mt-3 pt-3'} shrink-0 border-t border-[#d7bf98]`}
                    data-testid="home-mobile-tip"
                  >
                    <div
                      className={`rounded-[14px] border border-[#dcc6a0] bg-[rgba(255,250,242,0.66)] text-left text-[#5c4129] ${
                        isCompactMobileLayout ? 'px-3.5 py-2.5' : 'px-4 py-3'
                      }`}
                    >
                      <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#8c6321]">推理提示</p>
                      <HomeTipMessage key={`mobile-${initialTipIndex}`} initialTipIndex={initialTipIndex} />
                    </div>
                  </aside>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>

      {selectedDifficulty && activePreview ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#120d0a]/72 px-4 py-6 backdrop-blur-sm"
          role="dialog"
        >
          <button
            aria-label="关闭题单弹窗"
            className="absolute inset-0 cursor-default"
            onClick={closeSoupModal}
            type="button"
          />
          <div
            className={`relative z-10 flex max-h-[min(88dvh,820px)] w-full max-w-6xl flex-col overflow-hidden rounded-[24px] sm:rounded-[30px] shadow-[0_28px_80px_rgba(0,0,0,0.35)] ${mysteryTheme.stageCard}`}
          >
            <div
              className={`shrink-0 border-b border-[#8d6a45] ${isDesktopLayout ? 'px-4 py-4 sm:px-6' : 'px-4 pt-3 pb-3'}`}
            >
              <div className={`${isDesktopLayout ? 'flex items-start justify-between gap-4' : 'space-y-2.5'}`}>
                {isDesktopLayout ? (
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[#c7a26e]">
                      {SOUP_EYEBROWS[selectedDifficulty]}
                    </p>
                    <h3 className="mt-2 font-display text-3xl text-[#fff4db]">{activePreview.title}</h3>
                    <p className="mt-2 text-sm leading-7 text-[#d7c4a0]">
                      {activePreview.description} 当前共 {modalStories.length} 道题卡。
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p
                          className="font-display text-[1.85rem] leading-none text-[#f1c67d]"
                          data-testid="home-soup-modal-mobile-title"
                        >
                          {activePreview.title}·{SOUP_EYEBROWS[selectedDifficulty]}
                        </p>
                      </div>
                      <button
                        className="inline-flex min-w-[72px] items-center justify-center rounded-full border border-[#c19a69] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.02)_0px,rgba(120,88,42,0.02)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,252,246,0.98),rgba(247,237,216,0.94))] px-3 py-1.5 text-sm font-semibold text-[#4f3826] shadow-[0_4px_10px_rgba(83,52,27,0.05)] transition hover:-translate-y-px"
                        data-testid="home-soup-modal-close"
                        onClick={closeSoupModal}
                        type="button"
                      >
                        关闭
                      </button>
                    </div>
                    <p className="text-[0.98rem] leading-8 text-[#ead9bb]">
                      {activePreview.description} 当前共 {modalStories.length} 道题卡。
                    </p>
                  </>
                )}

                {isDesktopLayout ? (
                  <button
                    className="inline-flex min-w-[72px] items-center justify-center rounded-full border border-[#c19a69] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.02)_0px,rgba(120,88,42,0.02)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,252,246,0.98),rgba(247,237,216,0.94))] px-3.5 py-2 text-sm font-semibold text-[#4f3826] shadow-[0_4px_10px_rgba(83,52,27,0.05)] transition hover:-translate-y-px"
                    data-testid="home-soup-modal-close"
                    onClick={closeSoupModal}
                    type="button"
                  >
                    关闭
                  </button>
                ) : null}
              </div>
            </div>

            <div
              className="result-mobile-scrollbar min-h-0 flex-1 overflow-y-auto pl-4 pr-3 pt-4 pb-6 sm:pl-6 sm:pr-5 sm:pb-7"
              data-scroll-region="internal"
              data-testid="home-soup-modal-scroll"
            >
              <div className="grid gap-2.5 pb-1 pr-1 md:grid-cols-2 xl:grid-cols-3" onClickCapture={handleStoryCardClickCapture}>
                {modalStories.map((story) => (
                  <GameCard key={story.caseId} story={story} variant="compact" />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {resumePromptCaseId && resumePromptStory ? (
        <div
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#120d0a]/78 px-4 py-6 backdrop-blur-sm"
          role="dialog"
        >
          <button
            aria-label="关闭继续进度确认"
            className="absolute inset-0 cursor-default"
            onClick={closeResumePrompt}
            type="button"
          />
          <div
            className={`relative z-10 w-full max-w-xl max-h-[min(88dvh,820px)] overflow-hidden rounded-[24px] px-4 py-4 shadow-[0_28px_80px_rgba(0,0,0,0.35)] sm:rounded-[28px] sm:px-6 sm:py-6 ${mysteryTheme.stageCard}`}
          >
            <div
              className="max-h-[calc(min(88dvh,820px)-2rem)] overflow-y-auto px-1 py-1 sm:px-0 sm:py-0"
              data-scroll-region="internal"
              data-testid="home-resume-modal-scroll"
            >
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#c7a26e]">继续挑战</p>
              <h3 className="mt-3 font-display text-[2rem] text-[#fff4db] sm:text-3xl">
                发现这道题还有未完成的对局
              </h3>
              <p className="mt-3 text-sm leading-7 text-[#d7c4a0]">
                《{resumePromptStory.title}》还保留着上次的推理进度。你可以继续原来的对局，也可以重新开始这一题。
              </p>
              <div className="mt-5 flex flex-wrap justify-end gap-3">
                <button className={mysteryTheme.secondaryButton} onClick={closeResumePrompt} type="button">
                  取消
                </button>
                <button className={mysteryTheme.secondaryButton} onClick={continueActiveGame} type="button">
                  继续上次进度
                </button>
                <button className={mysteryTheme.primaryButton} onClick={restartFromCardSelection} type="button">
                  重新开始
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default Home

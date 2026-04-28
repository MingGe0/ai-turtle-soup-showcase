import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { stories } from './data/stories'

const { trackEventMock } = vi.hoisted(() => ({
  trackEventMock: vi.fn(),
}))

vi.mock('./services/analytics', () => ({
  trackEvent: trackEventMock,
}))

import Result, {
  pickRandomNextCaseId,
  pickRecommendedNextCaseId,
} from './pages/Result'
import { saveResultSession } from './services/storage'

function createJsonResponse(data: unknown): Response {
  return {
    ok: true,
    json: async () => data,
  } as Response
}

function mockMatchMedia(matches: boolean) {
  const mediaQueryList = {
    matches,
    media: '(min-width: 1024px)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }

  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue(mediaQueryList))
}

function renderResult(initialEntry = '/result/case-last-letter') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/result/:caseId" element={<Result />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Result', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    mockMatchMedia(true)
    vi.stubEnv('VITE_API_URL', '')
    trackEventMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('renders the mobile result layout as a merged dossier card with collapsible reasoning points', async () => {
    mockMatchMedia(false)

    saveResultSession({
      caseId: 'case-last-letter',
      sessionId: 'session-mobile-result',
      chatMessages: [
        {
          id: 'msg-mobile-1',
          role: 'user',
          content: '室友回来过吗？',
          type: 'question',
          timestamp: 1,
        },
        {
          id: 'msg-mobile-2',
          role: 'user',
          content: '我推理这和室友有关。',
          type: 'inference',
          timestamp: 10,
        },
      ],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'revealed',
      inputMode: 'question',
      totalHintLevels: 3,
      unlockedHints: ['这和某个熟人有关。'],
      solution: '室友回来把信取走了。',
    })

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-mobile-result',
            caseId: 'case-last-letter',
            title: '最后的来信',
            difficulty: 'easy',
            surface: '男人连续七天往信箱里塞信。',
            totalHintLevels: 3,
            hintLevel: 1,
            unlockedHints: ['这和某个熟人有关。'],
            messages: [
              {
                id: 'msg-mobile-1',
                role: 'user',
                content: '室友回来过吗？',
                type: 'question',
                timestamp: 1,
              },
              {
                id: 'msg-mobile-2',
                role: 'user',
                content: '我推理这和室友有关。',
                type: 'inference',
                timestamp: 10,
              },
            ],
            gameStatus: 'revealed',
            solution: '室友回来把信取走了。',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            summary: '这局你已经锁定了“室友回来过”这条主线。',
            keyPoints: ['信箱变空说明有人回来取走了信。'],
            nextSuggestion: '可以继续挑战下一题。',
          },
        }),
      )

    renderResult()

    expect(await screen.findByTestId('result-scene')).toBeInTheDocument()
    expect(screen.getByTestId('result-scene').parentElement).toHaveClass('max-w-[430px]')
    expect(screen.getByTestId('result-layout')).toHaveAttribute('data-layout-reference', 'mobile-truth-first')

    const mergedPaper = screen.getByTestId('result-mobile-dossier')
    expect(mergedPaper).toBeInTheDocument()
    expect(screen.queryByTestId('result-next-paper')).toBeNull()
    expect(screen.queryByTestId('result-mobile-hero')).toBeNull()
    expect(screen.queryByTestId('storyboard-strip-list')).toBeNull()
    expect(within(mergedPaper).queryByText('结果揭晓')).toBeNull()
    expect(within(mergedPaper).getByText('真相已经揭晓')).toBeInTheDocument()
    expect(within(mergedPaper).queryByText('这局也完成了完整回顾，可以继续挑战下一题。')).toBeNull()
    expect(within(mergedPaper).getByText('真相档案')).toBeInTheDocument()
    expect(within(mergedPaper).getByRole('heading', { level: 2, name: '最后的来信' })).toBeInTheDocument()
    expect(within(mergedPaper).queryByText('关键线索')).toBeNull()
    expect(within(mergedPaper).getByText('侦探卷宗')).toBeInTheDocument()
    expect(within(mergedPaper).queryByText('结案卷宗')).toBeNull()
    expect(within(mergedPaper).queryByText('摘要')).toBeNull()
    expect(mergedPaper).toHaveTextContent('提问次数：2')
    expect(mergedPaper).toHaveTextContent('使用提示：0')
    expect(mergedPaper).toHaveTextContent('用时：<1min')
    expect(mergedPaper).toHaveTextContent('结果：主动揭晓')
    expect(within(mergedPaper).getByTestId('result-mobile-scroll-zone')).toHaveClass('result-mobile-scrollbar')

    const reasoningToggle = within(mergedPaper).getByRole('button', { name: '关键推理点 1/3' })
    expect(reasoningToggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(mergedPaper).queryByTestId('mobile-review-keypoints')).toBeNull()

    expect(screen.getByRole('link', { name: '下一题推荐' })).toHaveAttribute('href', '/game/case-hiccup-gun')
    expect(screen.getByRole('link', { name: '随机来一题' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回大厅' })).toHaveAttribute('href', '/')

    fireEvent.click(reasoningToggle)

    const reasoningList = within(mergedPaper).getByTestId('mobile-review-keypoints')
    expect(reasoningList).toBeInTheDocument()
    expect(reasoningList).toHaveClass('border-t')
    const reasoningItems = within(reasoningList).getAllByRole('listitem')
    expect(reasoningItems).toHaveLength(3)
    expect(reasoningItems[0]).toHaveTextContent('1')
    expect(reasoningItems[0]).toHaveTextContent('已触达')
    expect(within(reasoningItems[0]).getByTestId('mobile-review-keypoint-status')).toHaveTextContent('已触达')
    expect(reasoningItems[1]).toHaveTextContent('2')
    expect(reasoningItems[1]).not.toHaveTextContent('已触达')
    expect(reasoningItems[2]).toHaveTextContent('3')
    expect(mergedPaper).toHaveTextContent('最后判断：信箱变空意味着有人回来拿走了信。')

    expect(within(mergedPaper).getByTestId('result-mobile-primary-action')).toBeInTheDocument()
    expect(within(mergedPaper).getByTestId('result-mobile-secondary-actions')).toBeInTheDocument()
  })

  it('renders the result scene from persisted session plus backend review', async () => {
    saveResultSession({
      caseId: 'case-last-letter',
      sessionId: 'session-last-letter',
      chatMessages: [
        {
          id: 'msg-1',
          role: 'assistant',
          content: '先从一个不是问题的问题开始吧。',
          type: 'guide',
          timestamp: 0,
        },
        {
          id: 'msg-2',
          role: 'user',
          content: '室友回来过吗？',
          type: 'question',
          timestamp: 65000,
        },
      ],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'solved',
      inputMode: 'guess',
      totalHintLevels: 3,
      unlockedHints: ['这和某个熟人有关。'],
      solution: '室友回来把信取走了。',
    })

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-last-letter',
            caseId: 'case-last-letter',
            title: '最后的来信',
            difficulty: 'easy',
            surface: '男人连续七天往信箱里塞信。',
            totalHintLevels: 3,
            hintLevel: 1,
            unlockedHints: ['这和某个熟人有关。'],
            messages: [
              {
                id: 'msg-1',
                role: 'assistant',
                content: '先从一个不是问题的问题开始吧。',
                type: 'guide',
                timestamp: 0,
              },
              {
                id: 'msg-2',
                role: 'user',
                content: '室友回来过吗？',
                type: 'question',
                timestamp: 65000,
              },
            ],
            gameStatus: 'solved',
            solution: '室友回来把信取走了。',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            summary: '你已经抓住了信箱和室友失联这两条主线。',
            keyPoints: ['男人在等室友回来。', '信箱变空说明信被取走了。'],
            nextSuggestion: '可以继续挑战同难度题目。',
          },
        }),
      )

    renderResult()

    expect(await screen.findByTestId('result-scene')).toBeInTheDocument()
    expect(screen.getByTestId('result-scene')).toHaveAttribute('data-mobile-layout', 'fullscreen')
    expect(screen.getByTestId('result-hero')).toBeInTheDocument()
    expect(screen.getByTestId('result-overview-grid')).toBeInTheDocument()
    expect(within(screen.getByTestId('result-overview-grid')).getByTestId('result-next-paper')).toBeInTheDocument()
    expect(screen.getByText('恭喜，')).toBeInTheDocument()
    expect(screen.getByText('推理成功！')).toBeInTheDocument()
    expect(screen.getByText('你已经把真相完整拼出来了。')).toBeInTheDocument()
    expect(screen.queryByText('真相大白')).not.toBeInTheDocument()
    expect(screen.getByTestId('result-scene').parentElement).toHaveClass('w-full')
    expect(screen.getByTestId('result-layout')).toHaveAttribute('data-layout-reference', 'case-desk')
    expect(screen.getByTestId('result-layout')).toHaveClass('overflow-hidden')
    expect(screen.getByTestId('result-layout').firstElementChild).toHaveClass('h-full')
    expect(screen.getByTestId('result-main-scroll-region')).toHaveAttribute('data-scroll-region', 'internal')
    expect(screen.getByTestId('result-review-paper')).toHaveClass('h-full')
    expect(screen.getByTestId('result-review-paper')).toHaveClass('overflow-hidden')
    expect(screen.getByTestId('result-truth-paper')).toHaveClass('h-full')
    expect(screen.getByTestId('result-truth-paper')).toHaveClass('overflow-hidden')
    expect(screen.getByTestId('review-ledger-list')).toBeInTheDocument()
    expect(screen.getByTestId('review-compact-stats')).toBeInTheDocument()
    expect(screen.getByTestId('storyboard-strip-list')).toBeInTheDocument()
    expect(screen.getByTestId('storyboard-keypoint-progress')).toHaveTextContent('本局已触达 1/3')
    expect(screen.getByTestId('storyboard-keypoint-status')).toHaveTextContent('已触达')
    expect(await screen.findByText('你已经抓住了信箱和室友失联这两条主线。')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '返回大厅' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: '下一题推荐' })).toHaveAttribute(
      'href',
      '/game/case-hiccup-gun',
    )
  })

  it('keeps the return action inside the challenge panel', async () => {
    saveResultSession({
      caseId: 'case-last-letter',
      sessionId: 'session-last-letter',
      chatMessages: [],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'solved',
      inputMode: 'guess',
      totalHintLevels: 3,
      unlockedHints: ['这和某个熟人有关。'],
      solution: '室友回来把信取走了。',
    })

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-last-letter',
            caseId: 'case-last-letter',
            title: '最后的来信',
            difficulty: 'easy',
            surface: '男人连续七天往信箱里塞信。',
            totalHintLevels: 3,
            hintLevel: 1,
            unlockedHints: ['这和某个熟人有关。'],
            messages: [],
            gameStatus: 'solved',
            solution: '室友回来把信取走了。',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            summary: '这局你已经抓住了关键矛盾。',
            keyPoints: ['信箱变空是关键线索。'],
            nextSuggestion: '可以继续挑战下一题。',
          },
        }),
      )

    renderResult()

    const challengePanel = await screen.findByTestId('result-cta-panel')

    expect(within(challengePanel).getByRole('link', { name: '返回大厅' })).toHaveAttribute(
      'href',
      '/',
    )
    expect(within(challengePanel).getByRole('link', { name: '下一题推荐' })).toBeInTheDocument()
    expect(screen.getByTestId('result-overview-grid')).toContainElement(
      screen.getByTestId('result-next-paper'),
    )
  })

  it('tracks the result page once and requests both session and review once', async () => {
    saveResultSession({
      caseId: 'case-last-letter',
      sessionId: 'session-last-letter',
      chatMessages: [],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'revealed',
      inputMode: 'question',
      totalHintLevels: 3,
      unlockedHints: ['这和某个熟人有关。'],
      solution: '室友回来把信取走了。',
    })

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-last-letter',
            caseId: 'case-last-letter',
            title: '最后的来信',
            difficulty: 'easy',
            surface: '男人连续七天往信箱里塞信。',
            totalHintLevels: 3,
            hintLevel: 1,
            unlockedHints: ['这和某个熟人有关。'],
            messages: [],
            gameStatus: 'revealed',
            solution: '室友回来把信取走了。',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            summary: '这局已经完成揭晓。',
            keyPoints: ['信箱变空说明对方回来过。'],
            nextSuggestion: '继续下一题。',
          },
        }),
      )

    renderResult()

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(2)
    })

    expect(await screen.findByText('真相已经揭晓')).toBeInTheDocument()
    expect(screen.getByText('这局也完成了完整回顾，可以继续挑战下一题。')).toBeInTheDocument()

    expect(fetch).toHaveBeenNthCalledWith(1, '/api/game/session/session-last-letter', undefined)
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'session-last-letter' }),
    })
    expect(
      trackEventMock.mock.calls.filter(
        ([name, payload]) => name === 'page_view' && payload?.pageName === 'result',
      ),
    ).toHaveLength(1)
  })

  it('falls back to the local review when the backend review fails', async () => {
    saveResultSession({
      caseId: 'case-hiccup-gun',
      sessionId: 'session-hiccup',
      chatMessages: [
        {
          id: 'msg-5',
          role: 'user',
          content: '他是在打嗝吗？',
          type: 'question',
          timestamp: 1,
        },
      ],
      hintLevel: 2,
      stallCount: 1,
      gameStatus: 'revealed',
      inputMode: 'question',
      totalHintLevels: 3,
      unlockedHints: ['和身体状态有关。', '和酒保的举动有关。'],
      solution: '酒保用惊吓帮他止住了打嗝。',
    })

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-hiccup',
            caseId: 'case-hiccup-gun',
            title: '碎掉的杯子',
            difficulty: 'easy',
            surface: '一个男人走进酒吧，要了一杯水。',
            totalHintLevels: 3,
            hintLevel: 2,
            unlockedHints: ['和身体状态有关。', '和酒保的举动有关。'],
            messages: [
              {
                id: 'msg-5',
                role: 'user',
                content: '他是在打嗝吗？',
                type: 'question',
                timestamp: 1,
              },
            ],
            gameStatus: 'revealed',
            solution: '酒保用惊吓帮他止住了打嗝。',
          },
        }),
      )
      .mockRejectedValueOnce(new Error('network down'))

    renderResult('/result/case-hiccup-gun')

    expect(await screen.findByTestId('result-scene')).toBeInTheDocument()
    expect(screen.getByTestId('result-cta-panel')).toBeInTheDocument()
    expect(
      await screen.findByText('这局你一共推进了 2 条线索，已经围绕《碎掉的杯子》完成了一次结构化复盘。'),
    ).toBeInTheDocument()
  })

  it('shows a not-found fallback for an unknown case', () => {
    renderResult('/result/case-missing')

    expect(screen.getByRole('link', { name: '返回首页' })).toBeInTheDocument()
  })

  it('selects a same-difficulty recommendation and excludes the current case from random picks', () => {
    expect(stories.length).toBeGreaterThan(1)
    expect(pickRecommendedNextCaseId('case-last-letter')).toBe('case-hiccup-gun')
    expect(pickRecommendedNextCaseId('case-hiccup-gun')).not.toBe('case-last-letter')
    expect(
      stories.find((story) => story.caseId === pickRecommendedNextCaseId('case-hiccup-gun'))?.difficulty,
    ).toBe('easy')

    expect(pickRandomNextCaseId('case-last-letter', () => 0)).toBe('case-hiccup-gun')
    expect(pickRandomNextCaseId('case-hiccup-gun', () => 0)).not.toBe('case-last-letter')
    expect(pickRandomNextCaseId('case-last-letter', () => 0)).not.toBe('case-last-letter')
  })
})

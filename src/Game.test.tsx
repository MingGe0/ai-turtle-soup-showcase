import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Game from './pages/Game'
import { saveActiveGame } from './services/storage'

function createJsonResponse(data: unknown): Response {
  return {
    ok: true,
    json: async () => data,
  } as Response
}

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((nextResolve, nextReject) => {
    resolve = nextResolve
    reject = nextReject
  })

  return {
    promise,
    resolve,
    reject,
  }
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

function renderGame(initialEntry = '/game/case-hiccup-gun') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/game/:caseId" element={<Game />} />
        <Route path="/result/:caseId" element={<div data-testid="result-page" />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Game', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    mockMatchMedia(false)
    vi.stubEnv('VITE_API_URL', '')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('starts a backend session and renders the mobile fullscreen layout', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-1',
          caseId: 'case-hiccup-gun',
          title: '酒吧里的枪声',
          surface: '一个男人走进酒吧，要了一杯水。',
          difficulty: 'easy',
          totalHintLevels: 3,
          hintLevel: 0,
          unlockedHints: [],
          messages: [],
          gameStatus: 'playing',
        },
      }),
    )

    renderGame()

    expect(await screen.findByTestId('game-scene')).toBeInTheDocument()
    expect(screen.getByTestId('game-scene')).toHaveAttribute('data-mobile-layout', 'fullscreen')
    expect(screen.getByTestId('game-scene').parentElement).toHaveClass('max-w-[430px]')
    expect(fetch).toHaveBeenCalledWith('/api/game/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caseId: 'case-hiccup-gun' }),
    })
    expect(screen.queryByTestId('game-case-paper')).toBeNull()
    expect(within(screen.getByTestId('chat-shell')).getByRole('link', { name: '返回大厅' })).toHaveAttribute('href', '/')
    expect(within(screen.getByTestId('chat-shell')).getByText('卷宗摘录')).toBeInTheDocument()
    expect(within(screen.getByTestId('chat-shell')).getByText('酒吧里的枪声')).toBeInTheDocument()
    expect(within(screen.getByTestId('chat-shell')).getByTestId('game-difficulty-tag')).toHaveTextContent('微光 · 入门')
    expect(within(screen.getByTestId('chat-shell')).getByText('一个男人走进酒吧，要了一杯水。')).toBeInTheDocument()
    expect(screen.queryByText('推理记录')).toBeNull()
    expect(screen.getByTestId('game-layout')).toHaveAttribute('data-layout-reference', 'mobile-case-thread')
    expect(screen.getByTestId('game-main-scroll-region')).toHaveAttribute('data-scroll-region', 'internal')
    expect(screen.getByTestId('game-mobile-actions')).toBeInTheDocument()
    expect(within(screen.getByTestId('game-mobile-actions')).getByRole('button', { name: '给提示' })).toHaveClass('w-[8rem]')
    expect(within(screen.getByTestId('game-mobile-actions')).getByRole('button', { name: '公布答案' })).toHaveClass('w-[8rem]')
    expect(screen.getByTestId('chat-shell')).toHaveAttribute('data-layout-variant', 'mobile')
    expect(screen.queryByTestId('game-mobile-topbar')).toBeNull()
    expect(screen.queryByTestId('game-clue-paper')).toBeNull()
    expect(screen.queryByTestId('game-difficulty-strip')).toBeNull()
    expect(screen.queryByTestId('game-progress-fill')).toBeNull()
  })

  it('shows a mobile clue progress button and toggles clue details on demand', async () => {
    const user = userEvent.setup()

    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-clues',
          caseId: 'case-friday-ride',
          title: '两副碗筷',
          surface: '一个单亲父亲下班回家，看到餐桌上已经摆好两副碗筷。',
          difficulty: 'easy',
          totalHintLevels: 3,
          hintLevel: 1,
          unlockedHints: ['关键不在餐具本身，而在“谁把它们摆好”。'],
          messages: [],
          gameStatus: 'playing',
        },
      }),
    )

    renderGame('/game/case-friday-ride')

    const clueButton = await screen.findByRole('button', { name: '线索 1/3' })

    expect(clueButton).toBeInTheDocument()
    expect(screen.queryByTestId('mobile-clue-panel')).toBeNull()

    await user.click(clueButton)

    const cluePanel = screen.getByTestId('mobile-clue-panel')
    expect(cluePanel).toBeInTheDocument()
    expect(within(screen.getByTestId('chat-scroll-region')).queryByTestId('mobile-clue-panel')).toBeNull()
    expect(cluePanel).toHaveTextContent('线索详情')
    expect(cluePanel).toHaveTextContent('关键不在餐具本身，而在“谁把它们摆好”。')
    expect(cluePanel).toHaveTextContent('？？？ 未知')

    await user.click(screen.getByRole('button', { name: '线索 1/3' }))

    expect(screen.queryByTestId('mobile-clue-panel')).toBeNull()
  })

  it('keeps the desktop dossier layout unchanged on wide screens', async () => {
    mockMatchMedia(true)

    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-desk',
          caseId: 'case-hiccup-gun',
          title: '酒吧里的枪声',
          surface: '一个男人走进酒吧，要了一杯水。',
          difficulty: 'easy',
          totalHintLevels: 3,
          hintLevel: 0,
          unlockedHints: [],
          messages: [],
          gameStatus: 'playing',
        },
      }),
    )

    renderGame()

    expect(await screen.findByTestId('game-scene')).toBeInTheDocument()
    expect(screen.getByTestId('game-scene').parentElement).toHaveClass('w-full')
    expect(screen.getByTestId('game-layout')).toHaveAttribute('data-layout-reference', 'desk-triad')
    expect(screen.getByTestId('game-layout')).toHaveClass('w-full')
    expect(screen.getByTestId('game-layout')).toHaveClass('flex-1')
    expect(screen.getByTestId('game-chat-paper')).toHaveClass('flex-1')
    expect(screen.getByTestId('chat-shell')).toHaveAttribute('data-layout-variant', 'desk')
    expect(screen.queryByTestId('game-mobile-actions')).toBeNull()
    expect(within(screen.getByTestId('chat-shell')).getByRole('link', { name: '返回大厅' })).toHaveAttribute('href', '/')
    expect(screen.queryByTestId('game-mobile-topbar')).toBeNull()
  })

  it('keeps the return action in the chat header on desktop', async () => {
    mockMatchMedia(true)

    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-2',
          caseId: 'case-elevator-rain',
          title: '十楼之后的楼梯',
          surface: '一个女人住在二十楼。',
          difficulty: 'medium',
          totalHintLevels: 3,
          hintLevel: 0,
          unlockedHints: [],
          messages: [],
          gameStatus: 'playing',
        },
      }),
    )

    renderGame('/game/case-elevator-rain')

    await screen.findByTestId('chat-shell')
    expect(
      within(screen.getByTestId('chat-shell')).getByRole('link', { name: '返回大厅' }),
    ).toHaveAttribute('href', '/')
    expect(
      within(screen.getByTestId('game-case-paper')).queryByRole('link', { name: '返回大厅' }),
    ).toBeNull()
    expect(screen.getByTestId('game-difficulty-tag')).toHaveTextContent('迷雾 · 标准')
  })

  it('restores an existing backend session instead of starting a new one', async () => {
    saveActiveGame({
      caseId: 'case-last-letter',
      sessionId: 'session-keep',
      chatMessages: [],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'playing',
      inputMode: 'question',
      totalHintLevels: 3,
      unlockedHints: ['这和某个熟人有关。'],
    })

    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-keep',
          caseId: 'case-last-letter',
          title: '最后的来信',
          surface: '男人连续七天往信箱里塞信。',
          difficulty: 'easy',
          totalHintLevels: 3,
          hintLevel: 1,
          unlockedHints: ['这和某个熟人有关。'],
          messages: [
            {
              id: 'msg-1',
              role: 'user',
              content: '这和某个熟人有关吗？',
              type: 'question',
              timestamp: 1,
            },
          ],
          gameStatus: 'playing',
        },
      }),
    )

    renderGame('/game/case-last-letter?guide=1')

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/game/session/session-keep', undefined)
    })
    expect(await screen.findByText('这和某个熟人有关吗？')).toBeInTheDocument()
    expect(screen.queryByText('已推进 1 / 3')).toBeNull()
  })

  it('starts a fresh backend session when restart is requested from the same case', async () => {
    saveActiveGame({
      caseId: 'case-hiccup-gun',
      sessionId: 'session-restart',
      chatMessages: [],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'playing',
      inputMode: 'question',
      totalHintLevels: 3,
      unlockedHints: ['first-hint'],
    })

    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-fresh',
          caseId: 'case-hiccup-gun',
          title: '閰掑惂閲岀殑鏋０',
          surface: '涓€涓敺浜鸿蛋杩涢厭鍚э紝瑕佷簡涓€鏉按銆?',
          difficulty: 'easy',
          totalHintLevels: 3,
          hintLevel: 0,
          unlockedHints: [],
          messages: [],
          gameStatus: 'playing',
        },
      }),
    )

    renderGame('/game/case-hiccup-gun?restart=1')

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/game/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId: 'case-hiccup-gun' }),
      })
    })
    expect(fetch).not.toHaveBeenCalledWith('/api/game/session/session-restart', undefined)
  })

  it('shows the tutorial overlay and advances it through backend messages', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'guide-session',
            caseId: 'case-last-letter',
            title: '最后的来信',
            surface: '男人连续七天往信箱里塞信。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 0,
            unlockedHints: [],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            reply: '是，和某位熟人有关。',
            replyType: 'answer',
            hintLevel: 1,
            gameStatus: 'playing',
            progress: 'advance',
            unlockedHints: ['这和某位熟人有关。'],
            messages: [
              {
                id: 'u-1',
                role: 'user',
                content: '这和某个熟人有关吗？',
                type: 'question',
                timestamp: 1,
              },
              {
                id: 'a-1',
                role: 'assistant',
                content: '是，和某位熟人有关。',
                type: 'answer',
                timestamp: 2,
              },
            ],
          },
        }),
      )

    renderGame('/game/case-last-letter?guide=1')

    const guideOverlay = await screen.findByTestId('guide-overlay')
    expect(screen.getAllByLabelText('汤探头像').length).toBeGreaterThan(0)
    expect(within(guideOverlay).getByText('第 1 步 / 共 4 步')).toBeInTheDocument()

    await user.click(within(guideOverlay).getByRole('button', { name: '这和某个熟人有关吗？' }))

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(2)
    })
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'guide-session',
        message: '这和某个熟人有关吗？',
        type: 'question',
      }),
    })
    expect(await screen.findByText('是，和某位熟人有关。')).toBeInTheDocument()
    expect(screen.queryByText('已推进 1 / 3')).toBeNull()
    expect(screen.queryByTestId('game-clue-paper')).toBeNull()
    expect(screen.getByTestId('guide-suggestion-button')).toHaveAttribute('data-guide-focus', 'active')
    expect(screen.getByTestId('guide-overlay')).toHaveTextContent('第 2 步 / 共 4 步')
  })

  it.skip('sends free-form why questions as inference instead of blocking them locally', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-3',
          caseId: 'case-hiccup-gun',
          title: '酒吧里的枪声',
          surface: '一个男人走进酒吧，要了一杯水。',
          difficulty: 'easy',
          totalHintLevels: 3,
          hintLevel: 0,
          unlockedHints: [],
          messages: [],
          gameStatus: 'playing',
        },
      }),
    )

    renderGame()

    await screen.findByTestId('game-scene')
    await user.type(screen.getByPlaceholderText('输入你的问题或推理...'), '他为什么会喝水{enter}')

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('他为什么会喝水')).toBeInTheDocument()
    expect(
      await screen.findByText(
        '这句话不太像一个是非问题。你可以试试“他是不是……吗？”这样的问法。',
      ),
    ).toBeInTheDocument()
  })

  it('sends free-form why questions as inference', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-3b',
            caseId: 'case-hiccup-gun',
            title: '酒吧里的枪声',
            surface: '一个男人走进酒吧，要了一杯水。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 0,
            unlockedHints: [],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            reply: '无关，这和当前推理方向无关。',
            replyType: 'answer',
            hintLevel: 0,
            gameStatus: 'playing',
            progress: 'stall',
            unlockedHints: [],
            messages: [
              {
                id: 'u-why',
                role: 'user',
                content: '他为什么会喝水',
                type: 'inference',
                timestamp: 1,
              },
              {
                id: 'a-why',
                role: 'assistant',
                content: '无关，这和当前推理方向无关。',
                type: 'answer',
                timestamp: 2,
              },
            ],
          },
        }),
      )

    renderGame()

    await screen.findByTestId('game-scene')
    await user.type(screen.getByPlaceholderText('输入你的问题或推理...'), '他为什么会喝水{enter}')

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-3b',
        message: '他为什么会喝水',
        type: 'inference',
      }),
    })
    expect(await screen.findByText('他为什么会喝水')).toBeInTheDocument()
    expect(await screen.findByText('无关，这和当前推理方向无关。')).toBeInTheDocument()
  })

  it('accepts binary questions even when the player omits the trailing question mark', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-binary-no-mark',
            caseId: 'case-hiccup-gun',
            title: '酒吧里的枪声',
            surface: '一个男人走进酒吧，要了一杯水。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 0,
            unlockedHints: [],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            reply: '不是。',
            replyType: 'answer',
            hintLevel: 0,
            gameStatus: 'playing',
            progress: 'stall',
            unlockedHints: [],
            messages: [
              {
                id: 'u-binary',
                role: 'user',
                content: '男人是逃犯吗',
                type: 'question',
                timestamp: 1,
              },
              {
                id: 'a-binary',
                role: 'assistant',
                content: '不是。',
                type: 'answer',
                timestamp: 2,
              },
            ],
          },
        }),
      )

    renderGame()

    await screen.findByTestId('game-scene')
    await user.type(screen.getByPlaceholderText('输入你的问题或推理...'), '男人是逃犯吗{enter}')

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-binary-no-mark',
        message: '男人是逃犯吗',
        type: 'inference',
      }),
    })
    expect(await screen.findByText('不是。')).toBeInTheDocument()
  })

  it('sends free-form reasoning as inference instead of forcing question or guess', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-inference',
            caseId: 'case-hiccup-gun',
            title: '门缝里的传单',
            surface: '独居老人出门前，把一张广告传单夹在门缝里。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 0,
            unlockedHints: [],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            reply: '是，这是关键线索。',
            replyType: 'answer',
            hintLevel: 1,
            gameStatus: 'playing',
            progress: 'advance',
            unlockedHints: ['关键不在传单内容，而在它为什么会被夹在门缝里。'],
            messages: [
              {
                id: 'u-inference',
                role: 'user',
                content: '传单是老人留下的标记',
                type: 'inference',
                timestamp: 1,
              },
              {
                id: 'a-inference',
                role: 'assistant',
                content: '是，这是关键线索。',
                type: 'answer',
                timestamp: 2,
              },
            ],
          },
        }),
      )

    renderGame()

    await screen.findByTestId('game-scene')
    await user.type(
      within(screen.getByTestId('chat-shell')).getByRole('textbox'),
      '传单是老人留下的标记{enter}',
    )

    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-inference',
        message: '传单是老人留下的标记',
        type: 'inference',
      }),
    })
    expect(await screen.findByText('是，这是关键线索。')).toBeInTheDocument()
  })

  it('renders the player message immediately while waiting for the backend reply', async () => {
    const user = userEvent.setup()
    const pendingMessageResponse = createDeferred<Response>()

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-pending',
            caseId: 'case-hiccup-gun',
            title: '閰掑惂閲岀殑鏋０',
            surface: '涓€涓敺浜鸿蛋杩涢厭鍚э紝瑕佷簡涓€鏉按銆?',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 0,
            unlockedHints: [],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockReturnValueOnce(pendingMessageResponse.promise)

    renderGame()

    await screen.findByTestId('game-scene')
    await user.type(
      within(screen.getByTestId('chat-shell')).getByRole('textbox'),
      '和人的身份有关吗？{enter}',
    )

    expect(await screen.findByText('和人的身份有关吗？')).toBeInTheDocument()

    pendingMessageResponse.resolve(
      createJsonResponse({
        success: true,
        data: {
          reply: '无关，请提出一个更具体的是非问题。',
          replyType: 'answer',
          hintLevel: 0,
          gameStatus: 'playing',
          progress: 'stall',
          unlockedHints: [],
          messages: [
            {
              id: 'u-pending',
              role: 'user',
              content: '和人的身份有关吗？',
              type: 'question',
              timestamp: 1,
            },
            {
              id: 'a-pending',
              role: 'assistant',
              content: '无关，请提出一个更具体的是非问题。',
              type: 'answer',
              timestamp: 2,
            },
          ],
        },
      }),
    )

    expect(
      await screen.findByText('无关，请提出一个更具体的是非问题。'),
    ).toBeInTheDocument()
  })

  it('does not send a hint request while the previous question is still pending', async () => {
    const pendingQuestionResponse = createDeferred<Response>()

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-race',
            caseId: 'case-friday-ride',
            title: '两副碗筷',
            surface: '一个单亲父亲下班回家，看到餐桌上已经摆好两副碗筷。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 0,
            unlockedHints: [],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockReturnValueOnce(pendingQuestionResponse.promise)

    renderGame('/game/case-friday-ride')

    await screen.findByTestId('game-scene')

    const textbox = within(screen.getByTestId('chat-shell')).getByRole('textbox')
    fireEvent.change(textbox, { target: { value: '他是在担心女儿吗？' } })
    fireEvent.keyDown(textbox, { key: 'Enter', code: 'Enter' })
    fireEvent.click(screen.getByRole('button', { name: '给提示' }))

    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-race',
        message: '他是在担心女儿吗？',
        type: 'inference',
      }),
    })

    pendingQuestionResponse.resolve(
      createJsonResponse({
        success: true,
        data: {
          reply: '是，他担心的是孩子。',
          replyType: 'answer',
          hintLevel: 1,
          gameStatus: 'playing',
          progress: 'advance',
          unlockedHints: ['关键不在餐具本身，而在“谁把它们摆好”。'],
          messages: [
            {
              id: 'u-race',
              role: 'user',
              content: '他是在担心女儿吗？',
              type: 'question',
              timestamp: 1,
            },
            {
              id: 'a-race',
              role: 'assistant',
              content: '是，他担心的是孩子。',
              type: 'answer',
              timestamp: 2,
            },
          ],
        },
      }),
    )

    expect(await screen.findByText('是，他担心的是孩子。')).toBeInTheDocument()
    expect(screen.queryByText('给我一个提示')).not.toBeInTheDocument()
  })

  it('treats a declarative solution statement as a guess and navigates to the result page', async () => {
    const user = userEvent.setup()

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-guess',
            caseId: 'case-hiccup-gun',
            title: '酒吧里的枪声',
            surface: '一个男人走进酒吧，要了一杯水。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 2,
            unlockedHints: ['酒保不是想伤害他。', '男人向酒保提要求，是为了缓解一个小毛病。'],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            reply: '你已经猜出答案了。',
            replyType: 'answer',
            hintLevel: 3,
            gameStatus: 'solved',
            progress: 'advance',
            unlockedHints: [
              '酒保不是想伤害他。',
              '男人向酒保提要求，是为了缓解一个小毛病。',
              '酒保用枪声吓止了他的打嗝。',
            ],
            messages: [
              {
                id: 'u-guess',
                role: 'user',
                content: '酒保用枪吓了一下男人，然后治好了他的打嗝',
                type: 'guess',
                timestamp: 1,
              },
              {
                id: 'a-guess',
                role: 'assistant',
                content: '你已经猜出答案了。',
                type: 'answer',
                timestamp: 2,
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-guess',
            caseId: 'case-hiccup-gun',
            title: '酒吧里的枪声',
            surface: '一个男人走进酒吧，要了一杯水。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 3,
            unlockedHints: [
              '酒保不是想伤害他。',
              '男人向酒保提要求，是为了缓解一个小毛病。',
              '酒保用枪声吓止了他的打嗝。',
            ],
            messages: [],
            gameStatus: 'solved',
            solution: '男人打嗝，酒保用枪吓他，打嗝好了。',
          },
        }),
      )

    renderGame()

    await screen.findByTestId('game-scene')
    await user.type(
      within(screen.getByTestId('chat-shell')).getByRole('textbox'),
      '酒保用枪吓了一下男人，然后治好了他的打嗝{enter}',
    )

    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-guess',
        message: '酒保用枪吓了一下男人，然后治好了他的打嗝',
        type: 'inference',
      }),
    })
    expect(await screen.findByTestId('result-page')).toBeInTheDocument()
  })

  it('treats a solution-style question as a guess and navigates to the result page', async () => {
    const user = userEvent.setup()

    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-guess-question',
            caseId: 'case-hiccup-gun',
            title: '酒吧里的枪声',
            surface: '一个男人走进酒吧，要了一杯水。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 2,
            unlockedHints: ['酒保不是想伤害他。', '男人向酒保提要求，是为了缓解一个小毛病。'],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            reply: '你已经猜出答案了。',
            replyType: 'answer',
            hintLevel: 3,
            gameStatus: 'solved',
            progress: 'advance',
            unlockedHints: [
              '酒保不是想伤害他。',
              '男人向酒保提要求，是为了缓解一个小毛病。',
              '酒保用枪声吓止了他的打嗝。',
            ],
            messages: [
              {
                id: 'u-guess-question',
                role: 'user',
                content: '酒保拿枪是为了吓唬男人，然后治好了他的打嗝吗',
                type: 'guess',
                timestamp: 1,
              },
              {
                id: 'a-guess-question',
                role: 'assistant',
                content: '你已经猜出答案了。',
                type: 'answer',
                timestamp: 2,
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-guess-question',
            caseId: 'case-hiccup-gun',
            title: '酒吧里的枪声',
            surface: '一个男人走进酒吧，要了一杯水。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 3,
            unlockedHints: [
              '酒保不是想伤害他。',
              '男人向酒保提要求，是为了缓解一个小毛病。',
              '酒保用枪声吓止了他的打嗝。',
            ],
            messages: [],
            gameStatus: 'solved',
            solution: '男人打嗝，酒保用枪吓他，打嗝好了。',
          },
        }),
      )

    renderGame()

    await screen.findByTestId('game-scene')
    await user.type(
      within(screen.getByTestId('chat-shell')).getByRole('textbox'),
      '酒保拿枪是为了吓唬男人，然后治好了他的打嗝吗{enter}',
    )

    expect(fetch).toHaveBeenNthCalledWith(2, '/api/game/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'session-guess-question',
        message: '酒保拿枪是为了吓唬男人，然后治好了他的打嗝吗',
        type: 'inference',
      }),
    })
    expect(await screen.findByTestId('result-page')).toBeInTheDocument()
  })

  it('calls the reveal endpoint and navigates to the result page after confirmation', async () => {
    const user = userEvent.setup()
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            sessionId: 'session-4',
            caseId: 'case-last-letter',
            title: '最后的来信',
            surface: '男人连续七天往信箱里塞信。',
            difficulty: 'easy',
            totalHintLevels: 3,
            hintLevel: 0,
            unlockedHints: [],
            messages: [],
            gameStatus: 'playing',
          },
        }),
      )
      .mockResolvedValueOnce(
        createJsonResponse({
          success: true,
          data: {
            solution: '室友回来把信取走了。',
            gameStatus: 'revealed',
          },
        }),
      )

    renderGame('/game/case-last-letter')

    await screen.findByTestId('game-scene')
    await user.click(screen.getByRole('button', { name: '公布答案' }))
    await user.click(screen.getByRole('button', { name: '确认' }))

    expect(fetch).toHaveBeenLastCalledWith('/api/game/reveal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: 'session-4' }),
    })
    expect(await screen.findByTestId('result-page')).toBeInTheDocument()
  })
})


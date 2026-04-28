import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Home from './pages/Home'
import { stories } from './data/stories'
import { saveActiveGame, setGuideCompleted } from './services/storage'
import type { ChatMessage } from './types/game'

const DESKTOP_QUERY = '(min-width: 1024px)'
const COMPACT_MOBILE_QUERY = '(max-width: 390px)'

function createMessage(id: string): ChatMessage {
  return {
    id,
    role: 'user',
    content: id,
    type: 'question',
    timestamp: 1,
  }
}

function renderHome(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/game/:caseId" element={<div data-testid="game-page" />} />
      </Routes>
    </MemoryRouter>,
  )
}

function mockMatchMedia(desktopMatches: boolean, compactMobileMatches = false) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches:
        query === DESKTOP_QUERY
          ? desktopMatches
          : query === COMPACT_MOBILE_QUERY
            ? compactMobileMatches
            : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

afterEach(() => {
  window.localStorage.clear()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Home', () => {
  it('shows a continue entry for an unfinished game', () => {
    saveActiveGame({
      caseId: 'case-hiccup-gun',
      sessionId: 'session-1',
      chatMessages: [createMessage('m1'), createMessage('m2'), createMessage('m3')],
      hintLevel: 2,
      stallCount: 1,
      gameStatus: 'playing',
      inputMode: 'guess',
    })

    renderHome()

    const continueLink = document.querySelector('a[href="/game/case-hiccup-gun"]')
    const ctaRow = screen.getByTestId('home-action-cta-row')
    const resumeGrid = screen.getByTestId('home-action-cta-grid-resume')
    const startLink = screen.getByTestId('home-start-card')

    expect(continueLink).toBeInTheDocument()
    expect(screen.getByTestId('home-continue-card')).toBeInTheDocument()
    expect(screen.getByTestId('home-continue-card')).toHaveTextContent(
      stories.find((story) => story.caseId === 'case-hiccup-gun')!.title,
    )
    expect(resumeGrid).toHaveClass('grid-cols-2')
    expect(within(ctaRow).getAllByRole('link')).toHaveLength(3)
    expect(within(ctaRow).getByRole('button', { name: '随机来一题' })).toBeInTheDocument()
    expect(startLink).toHaveClass('border-[#b5956f]')
    expect(screen.getByTestId('home-continue-card')).toHaveClass('border-[#c99643]')
    expect(screen.getByTestId('home-action-tip-strip')).toBeInTheDocument()
  })

  it('swaps the desktop start and continue emphasis when a resumable game exists', () => {
    mockMatchMedia(true)

    saveActiveGame({
      caseId: 'case-hiccup-gun',
      sessionId: 'session-desktop-resume',
      chatMessages: [createMessage('m1')],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'playing',
      inputMode: 'question',
    })

    renderHome()

    const actionPaper = screen.getByTestId('home-action-paper')
    const startLink = within(actionPaper).getByRole('link', { name: '开始推理（推荐入门题）' })
    const continueLink = screen.getByTestId('home-continue-card')

    expect(startLink).toHaveClass('border-[#d4b27b]')
    expect(continueLink).toHaveClass('border-[#ca9a4f]')
  })

  it('reduces the new-user emphasis after the guide is completed', () => {
    setGuideCompleted(false)

    const { rerender } = renderHome()

    const initialActionLinks = within(screen.getByTestId('home-action-paper')).getAllByRole('link')
    expect(initialActionLinks[0]).toHaveClass('border-[#c99643]')

    window.localStorage.clear()
    setGuideCompleted(true)

    rerender(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/game/:caseId" element={<div data-testid="game-page" />} />
        </Routes>
      </MemoryRouter>,
    )

    const mutedActionLinks = within(screen.getByTestId('home-action-paper')).getAllByRole('link')
    expect(mutedActionLinks[0]).toHaveClass('border-[#d8c3a1]')
  })

  it('renders the revamped homepage layout', () => {
    renderHome()

    expect(screen.getByTestId('home-root')).toHaveAttribute('data-desktop-scroll', 'adaptive')
    expect(screen.getByTestId('home-root')).toHaveAttribute('data-mobile-layout', 'fullscreen')
    expect(screen.getByTestId('home-root')).toHaveClass('fixed')
    expect(screen.getByTestId('home-root')).toHaveClass('inset-0')
    expect(screen.getByTestId('home-layout')).toHaveAttribute('data-mobile-density', 'regular')
    expect(screen.getByTestId('home-layout')).toHaveAttribute('data-layout-reference', 'mobile-single-card')
    expect(screen.getByTestId('home-layout')).toHaveClass('rounded-[28px]')
    expect(screen.getByTestId('home-mobile-stage')).toBeInTheDocument()
    expect(screen.queryByTestId('home-mascot-paper')).not.toBeInTheDocument()
    expect(screen.getByTestId('home-action-paper')).toBeInTheDocument()
    expect(screen.getByTestId('home-action-tip-strip')).toHaveClass('hidden')
    expect(screen.getByTestId('home-soup-paper')).toBeInTheDocument()
    expect(screen.getByTestId('home-soup-list-scroll')).toHaveAttribute('data-scroll-region', 'internal')
    expect(screen.getByTestId('home-soup-list-scroll')).toHaveClass('result-mobile-scrollbar')
    expect(screen.getByTestId('home-soup-mobile-list')).toHaveClass('grid-cols-1')
    expect(screen.getByTestId('home-soup-mobile-card-easy')).toHaveClass('min-h-[5.75rem]')
    expect(screen.getByTestId('home-soup-mobile-card-easy')).toHaveClass('items-center')
    expect(screen.queryByText('纸签题单')).not.toBeInTheDocument()
    expect(screen.getByTestId('home-soup-mobile-heading')).toHaveTextContent('精选题单')
    expect(screen.getByTestId('home-stage-hero')).toBeInTheDocument()
    expect(screen.getByTestId('home-soup-preview')).toBeInTheDocument()
    expect(screen.getByTestId('home-mobile-tip')).toBeInTheDocument()
    expect(within(screen.getByTestId('home-mobile-tip')).getByText('推理提示')).toBeInTheDocument()
    expect(screen.getByText('入门')).toBeInTheDocument()
    expect(screen.getByText('标准')).toBeInTheDocument()
    expect(screen.getByText('进阶')).toBeInTheDocument()
  })

  it('uses a compact density on small mobile screens only', () => {
    mockMatchMedia(false, true)

    renderHome()

    expect(screen.getByTestId('home-layout')).toHaveAttribute('data-mobile-density', 'compact')
    expect(screen.getByTestId('home-hero-portrait-wrap')).toHaveClass('h-[5.35rem]')
    expect(screen.getByTestId('home-soup-mobile-card-easy')).toHaveClass('min-h-[5.05rem]')
    expect(screen.getByTestId('home-mobile-tip')).toHaveClass('mt-2.5')
  })

  it('shows refined intro copy and a persistent tip strip when there is no active game', () => {
    renderHome()

    const actionPaper = screen.getByTestId('home-action-paper')

    expect(
      within(actionPaper).getByText((_, element) =>
        element?.tagName === 'P' && (element.textContent?.includes('AI 主持 · 即问即答 · 随开随玩') ?? false),
      ),
    ).toBeInTheDocument()
    expect(screen.getByTestId('home-action-cta-row')).toBeInTheDocument()
    expect(within(screen.getByTestId('home-action-cta-row')).getAllByRole('link')).toHaveLength(2)
    expect(
      within(screen.getByTestId('home-action-cta-row')).getByRole('button', { name: '随机来一题' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('home-start-card')).toHaveTextContent('开始推理（推荐入门题）')
    expect(screen.getByTestId('home-action-tip-strip')).toBeInTheDocument()
    expect(screen.getByText('推理小技巧')).toBeInTheDocument()
    expect(screen.queryByTestId('home-continue-card')).not.toBeInTheDocument()
  })

  it('rotates detective tips one at a time over time', () => {
    vi.useFakeTimers()

    renderHome()
    const mobileTip = screen.getByTestId('home-mobile-tip')

    expect(
      within(mobileTip).getByText('先抓住最不合理的细节，再围绕它持续追问，往往能更快逼近真相。'),
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(6000)
    })

    expect(
      within(mobileTip).getByText('当回答开始重复时，试着换一个角度提问，而不是把原问题说得更长。'),
    ).toBeInTheDocument()
    expect(
      within(mobileTip).queryByText('先抓住最不合理的细节，再围绕它持续追问，往往能更快逼近真相。'),
    ).not.toBeInTheDocument()
  })

  it('separates the guide entry from the normal start entry', () => {
    renderHome()

    const actionPaper = screen.getByTestId('home-action-paper')
    const actionLinks = within(actionPaper).getAllByRole('link')

    expect(actionLinks).toHaveLength(2)
    expect(actionLinks[0]).toHaveAttribute('href', '/game/case-hiccup-gun')
    expect(actionLinks[1]).toHaveAttribute('href', '/game/case-last-letter?guide=1')
  })

  it('opens a soup modal with matching story cards when a soup preview is clicked', async () => {
    const user = userEvent.setup()

    renderHome()

    await user.click(screen.getByRole('button', { name: '打开迷雾题单' }))

    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(within(dialog).getByTestId('home-soup-modal-scroll')).toHaveAttribute(
      'data-scroll-region',
      'internal',
    )
    expect(within(dialog).getByTestId('home-soup-modal-scroll')).toHaveClass('result-mobile-scrollbar')
    expect(within(dialog).getByTestId('home-soup-modal-scroll')).toHaveClass('pr-3')
    expect(within(dialog).getByTestId('home-soup-modal-scroll')).toHaveClass('pb-6')
    expect(within(dialog).getByTestId('home-soup-modal-mobile-title')).toHaveTextContent('迷雾·标准')
    expect(within(dialog).getByTestId('home-soup-modal-close')).toHaveClass('rounded-full')
    expect(within(dialog).getByTestId('home-soup-modal-close')).toHaveClass('min-w-[72px]')
    expect(
      within(dialog).getByRole('link', {
        name: stories.find((story) => story.caseId === 'case-elevator-rain')!.title,
      }),
    ).toHaveAttribute('data-card-variant', 'compact')
    expect(
      within(dialog).getByRole('link', {
        name: stories.find((story) => story.caseId === 'case-elevator-rain')!.title,
      }),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('link', {
        name: stories.find((story) => story.caseId === 'case-hotel-bankrupt')!.title,
      }),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('link', {
        name: stories.find((story) => story.caseId === 'case-empty-stage')!.title,
      }),
    ).toBeInTheDocument()
    expect(
      within(dialog).queryByRole('link', {
        name: stories.find((story) => story.caseId === 'case-last-letter')!.title,
      }),
    ).not.toBeInTheDocument()
  })

  it('keeps the guide case out of the formal difficulty modal and shows three easy cases', async () => {
    const user = userEvent.setup()

    renderHome()

    await user.click(screen.getByRole('button', { name: '打开微光题单' }))

    const dialog = screen.getByRole('dialog')
    const storyLinks = within(dialog).getAllByRole('link')

    expect(storyLinks).toHaveLength(3)
    expect(
      within(dialog).queryByRole('link', {
        name: stories.find((story) => story.caseId === 'case-last-letter')!.title,
      }),
    ).not.toBeInTheDocument()
  })

  it('closes the soup modal when escape is pressed', async () => {
    const user = userEvent.setup()

    renderHome()

    await user.click(screen.getByRole('button', { name: '打开暗影题单' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks whether to continue when selecting the same unfinished case from a card', async () => {
    const user = userEvent.setup()

    saveActiveGame({
      caseId: 'case-hiccup-gun',
      sessionId: 'session-1',
      chatMessages: [createMessage('m1'), createMessage('m2')],
      hintLevel: 1,
      stallCount: 0,
      gameStatus: 'playing',
      inputMode: 'question',
    })

    renderHome()

    await user.click(screen.getByRole('button', { name: '打开微光题单' }))

    const difficultyDialog = screen.getByRole('dialog')
    await user.click(
      within(difficultyDialog).getByRole('link', {
        name: stories.find((story) => story.caseId === 'case-hiccup-gun')!.title,
      }),
    )

    expect(await screen.findByText('发现这道题还有未完成的对局')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '继续上次进度' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '重新开始' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '取消' })).toBeInTheDocument()
    expect(screen.getByTestId('home-resume-modal-scroll')).toHaveAttribute(
      'data-scroll-region',
      'internal',
    )
  })
})

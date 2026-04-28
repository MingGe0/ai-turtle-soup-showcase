import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import App from './App'

function createJsonResponse(data: unknown): Response {
  return {
    ok: true,
    json: async () => data,
  } as Response
}

describe('App routes', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    vi.stubEnv('VITE_API_URL', '')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('renders the home page at root', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByTestId('home-root')).toBeInTheDocument()
    expect(screen.getByTestId('home-layout')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '欢迎来到推理世界' })).toBeInTheDocument()
  })

  it('renders the game page with route params', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      createJsonResponse({
        success: true,
        data: {
          sessionId: 'session-route',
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

    render(
      <MemoryRouter initialEntries={['/game/case-last-letter']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByTestId('game-scene')).toBeInTheDocument()
    expect(screen.getByTestId('game-layout')).toBeInTheDocument()
    expect(screen.getByTestId('game-mobile-dossier')).toBeInTheDocument()
    expect(screen.getByText('最后的来信')).toBeInTheDocument()
    expect(screen.getByText('卷宗摘录')).toBeInTheDocument()
  })

  it('renders the result page with route params', async () => {
    render(
      <MemoryRouter initialEntries={['/result/case-last-letter']}>
        <App />
      </MemoryRouter>,
    )

    expect(await screen.findByTestId('result-scene')).toBeInTheDocument()
    expect(screen.getAllByText('最后的来信').length).toBeGreaterThan(0)
    expect(screen.getByText('侦探卷宗')).toBeInTheDocument()
    expect(screen.getByText('真相档案')).toBeInTheDocument()
  })
})

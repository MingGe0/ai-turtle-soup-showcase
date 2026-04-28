import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ChatBox from './components/ChatBox'
import type { ChatMessage, InputMode } from './types/game'

function createMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'msg-1',
    role: 'assistant',
    content: '先从一个是非问题开始吧。',
    type: 'guide',
    timestamp: Date.now(),
    ...overrides,
  }
}

describe('ChatBox', () => {
  it('shows an empty-state hint when there are no messages yet', () => {
    render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    expect(screen.getByText('这里会记录你和汤探的推理过程。')).toBeInTheDocument()
    expect(screen.getByText('直接输入问题，或者用一句完整推理尝试结案。')).toBeInTheDocument()
  })

  it('renders detective avatars for assistant, player, and loading state', () => {
    render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading
        messages={[
          createMessage(),
          createMessage({
            id: 'msg-2',
            role: 'user',
            content: '狗狗是被惊吓到的吗？',
            type: 'question',
          }),
        ]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    expect(screen.getAllByLabelText('汤探头像').length).toBeGreaterThan(0)
    expect(screen.getByLabelText('玩家头像')).toBeInTheDocument()
  })

  it('submits on Enter and clears the draft', async () => {
    const user = userEvent.setup()
    const handleSend = vi.fn()

    render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={handleSend}
      />,
    )

    const input = screen.getByPlaceholderText('输入你的问题或推理...')

    await user.type(input, '这是事故吗？{enter}')

    expect(handleSend).toHaveBeenCalledWith('这是事故吗？')
    expect(input).toHaveValue('')
  })

  it('does not submit while Chinese IME composition is active', () => {
    const handleSend = vi.fn()

    render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={handleSend}
      />,
    )

    const input = screen.getByPlaceholderText('输入你的问题或推理...')

    fireEvent.compositionStart(input)
    fireEvent.change(input, { target: { value: 'ni' } })
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' })

    expect(handleSend).not.toHaveBeenCalled()

    fireEvent.compositionEnd(input)
    fireEvent.change(input, { target: { value: '你好' } })
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' })

    expect(handleSend).toHaveBeenCalledWith('你好')
  })

  it('renders the tutorial as a floating overlay instead of a normal card below messages', () => {
    render(
      <ChatBox
        errorMessage={null}
        guidePlan={{
          step: 1,
          totalSteps: 4,
          title: '先确认这件事是否和熟人有关。',
          description: '新手局只需要点按钮，我会自动替你发出问题。',
          suggestion: {
            label: '这和某个熟人有关吗？',
            mode: 'question',
            note: '先确认故事是不是围绕人物关系展开。',
          },
          lockedInput: true,
        }}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    expect(screen.getByTestId('guide-overlay')).toBeInTheDocument()
    expect(screen.getByTestId('guide-suggestion-button')).toHaveAttribute('data-guide-focus', 'active')
    expect(screen.getByText('第 1 步 / 共 4 步')).toBeInTheDocument()
    expect(screen.getByText('先确认这件事是否和熟人有关。')).toBeInTheDocument()
    expect(screen.getByText('点击继续')).toBeInTheDocument()
    expect(screen.queryByText('贴纸提示')).not.toBeInTheDocument()
    expect(screen.queryByText('新手局只需要点按钮，我会自动替你发出问题。')).not.toBeInTheDocument()
    expect(screen.queryByText('先确认故事是不是围绕人物关系展开。')).not.toBeInTheDocument()
  })

  it('locks the input area during the tutorial flow', () => {
    render(
      <ChatBox
        errorMessage={null}
        guidePlan={{
          step: 2,
          totalSteps: 4,
          title: '继续确认信件的性质。',
          description: '新手局只需要点按钮，我会自动替你发出问题。',
          suggestion: {
            label: '信箱里放的是写给熟人的内容吗？',
            mode: 'question',
            note: '继续往下收紧问题范围。',
          },
          lockedInput: true,
        }}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    expect(screen.getByPlaceholderText('新手局请直接点击引导卡继续')).toBeDisabled()
    expect(screen.getByRole('button', { name: '请按引导继续' })).toBeDisabled()
  })

  it('shows error text and keeps the textbox available while loading', () => {
    render(
      <ChatBox
        errorMessage="API Key 未配置"
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    expect(screen.getByText('API Key 未配置')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '发送' })).toBeDisabled()
    expect(screen.getByRole('textbox')).toBeEnabled()
  })

  it('keeps the textbox focused while a reply is loading', async () => {
    const user = userEvent.setup()
    const handleSend = vi.fn()
    const { rerender } = render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={handleSend}
      />,
    )

    const input = screen.getByRole('textbox')

    input.focus()
    await user.type(input, '杩欏拰韬唤鏈夊叧鍚楋紵{enter}')

    rerender(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading
        messages={[
          createMessage(),
          createMessage({
            id: 'msg-2',
            role: 'user',
            content: '杩欏拰韬唤鏈夊叧鍚楋紵',
            type: 'question',
          }),
        ]}
        onGuideSuggestion={vi.fn()}
        onSend={handleSend}
      />,
    )

    expect(handleSend).toHaveBeenCalledWith('杩欏拰韬唤鏈夊叧鍚楋紵')
    expect(input).toHaveFocus()
    expect(input).toBeEnabled()
  })

  it('scrolls to the latest message when messages change', () => {
    const scrollIntoView = vi.fn()
    window.HTMLElement.prototype.scrollIntoView = scrollIntoView

    const { rerender } = render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    rerender(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        messages={[
          createMessage(),
          createMessage({
            id: 'msg-2',
            role: 'user',
            content: '故事和工作有关吗？',
            type: 'question',
          }),
        ]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    expect(scrollIntoView).toHaveBeenCalled()
  })

  it('uses the result-page scrollbar style for the chat thread region', () => {
    render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        layoutMode="mobile"
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
      />,
    )

    expect(screen.getByTestId('chat-scroll-region')).toHaveClass('result-mobile-scrollbar')
  })

  it('renders clue panels above the chat thread and keeps the mobile composer compact', () => {
    render(
      <ChatBox
        errorMessage={null}
        guidePlan={null}
        headerEyebrow="侦探对话"
        headerTitle=""
        inputMode={'question' satisfies InputMode}
        isLoading={false}
        layoutMode="mobile"
        messages={[createMessage()]}
        onGuideSuggestion={vi.fn()}
        onSend={vi.fn()}
        panelContent={<div data-testid="mobile-panel">线索详情</div>}
        topContent={<div>题面头部</div>}
      />,
    )

    expect(screen.queryByText('推理记录')).not.toBeInTheDocument()
    expect(screen.getByTestId('mobile-panel')).toBeInTheDocument()
    expect(screen.getByRole('textbox')).toHaveClass('min-h-[38px]')
    expect(screen.getByRole('button', { name: '发送' })).toHaveClass('min-w-[68px]')
    expect(within(screen.getByTestId('chat-scroll-region')).queryByTestId('mobile-panel')).toBeNull()
  })
})


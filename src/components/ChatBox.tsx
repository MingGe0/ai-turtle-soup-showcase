import { type ReactNode, useEffect, useRef, useState } from 'react'
import Message from './Message'
import ChatRoleAvatar from './ChatRoleAvatar'
import { mysteryTheme } from '../styles/mysteryTheme'
import type { ChatMessage, InputMode } from '../types/game'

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

type ChatBoxProps = {
  errorMessage: string | null
  footerTopContent?: ReactNode
  guideFocus?: 'suggestion' | 'clue'
  guidePlan: GuidePlan | null
  headerAction?: ReactNode
  headerEyebrow?: string
  headerTitle?: string
  inputMode: InputMode
  isLoading: boolean
  layoutMode?: 'desk' | 'mobile'
  messages: ChatMessage[]
  onGuideSuggestion: (suggestion: GuideSuggestion) => void
  onSend: (content: string) => void
  panelContent?: ReactNode
  topContent?: ReactNode
  threadTopContent?: ReactNode
}

function ChatBox({
  errorMessage,
  footerTopContent,
  guideFocus = 'suggestion',
  guidePlan,
  headerAction,
  headerEyebrow,
  headerTitle,
  isLoading,
  layoutMode = 'desk',
  messages,
  onGuideSuggestion,
  onSend,
  panelContent,
  topContent,
  threadTopContent,
}: ChatBoxProps) {
  const [draft, setDraft] = useState('')
  const [isComposing, setIsComposing] = useState(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [isLoading, messages])

  function handleSubmit() {
    const trimmedDraft = draft.trim()

    if (!trimmedDraft || isLoading || guidePlan?.lockedInput) {
      return
    }

    onSend(trimmedDraft)
    setDraft('')
  }

  const isMobileLayout = layoutMode === 'mobile'
  const inputLocked = guidePlan?.lockedInput ?? false
  const placeholder = inputLocked ? '新手局请直接点击引导卡继续' : '输入你的问题或推理...'
  const buttonLabel = inputLocked ? '请按引导继续' : '发送'
  const resolvedHeaderEyebrow = headerEyebrow ?? (isMobileLayout ? '对话区' : '对话纸面')
  const resolvedHeaderTitle = headerTitle ?? (isMobileLayout ? '推理记录' : '侦探对话记录')

  const shellClassName = isMobileLayout
    ? 'relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-[26px] border border-[#ceb080] bg-[linear-gradient(180deg,rgba(252,245,231,0.99),rgba(243,229,196,0.97))] shadow-[0_14px_28px_rgba(75,52,28,0.12)]'
    : 'relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-[32px] border border-[#c79e69] bg-[linear-gradient(180deg,rgba(251,243,221,0.99),rgba(243,230,197,0.97))] shadow-[0_20px_42px_rgba(75,52,28,0.16)]'
  const headerClassName = isMobileLayout
    ? 'flex items-center justify-between gap-3 border-b border-[#d8bd91]/80 px-4 py-1.5'
    : 'flex items-end justify-between gap-4 border-b border-[#d1b080]/75 px-5 py-4 sm:px-6'
  const headerEyebrowClassName =
    isMobileLayout && !resolvedHeaderTitle
      ? 'text-[1.02rem] font-semibold tracking-[0.08em] text-[#8c6321]'
      : 'text-sm font-semibold uppercase tracking-[0.22em] text-[#8c6321]'
  const headerTitleClassName = isMobileLayout
    ? 'mt-1 text-base font-semibold leading-none text-ink'
    : 'mt-1 font-display text-[1.8rem] leading-none text-ink'
  const paperFrameClassName = isMobileLayout
    ? 'relative min-h-0 flex-1 px-3 pt-2 pb-1.5'
    : 'relative min-h-0 flex-1 px-4 py-4 sm:px-5'
  const paperScrollClassName = isMobileLayout
    ? 'result-mobile-scrollbar h-full min-h-0 overflow-y-auto px-2 py-1.5'
    : 'result-mobile-scrollbar h-full min-h-0 overflow-y-auto px-4 py-4'
  const footerClassName = isMobileLayout
    ? 'border-t border-[#d8bd91]/70 bg-[linear-gradient(180deg,rgba(252,245,231,0.98),rgba(244,231,200,0.96))] px-3 pt-2 pb-2.5'
    : 'border-t border-[#d1b080]/75 bg-[linear-gradient(180deg,rgba(244,226,176,0.98),rgba(237,210,149,0.95))] px-4 py-3 sm:px-5'
  const inputRowClassName = isMobileLayout
    ? 'flex items-center gap-2 rounded-[14px] border border-[#cdb07c] bg-[rgba(255,249,238,0.94)] px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]'
    : 'flex items-center gap-3 rounded-[14px] border border-[#cdb07c] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.02)_0px,rgba(120,88,42,0.02)_1px,transparent_1px,transparent_9px),rgba(255,248,233,0.94)] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]'

  return (
    <section
      className={shellClassName}
      data-layout-style={isMobileLayout ? 'mobile-thread' : 'detective-notebook'}
      data-layout-variant={layoutMode}
      data-testid="chat-shell"
    >
      {topContent ? (
        <div
          className={
            isMobileLayout
              ? 'shrink-0 border-b border-[#d8bd91]/80 px-4 py-3'
              : 'shrink-0 border-b border-[#d1b080]/75 px-5 py-4 sm:px-6'
          }
        >
          {topContent}
        </div>
      ) : null}

      <header className={headerClassName}>
        <div className="min-w-0">
          {resolvedHeaderEyebrow ? (
            <p className={headerEyebrowClassName}>
              {resolvedHeaderEyebrow}
            </p>
          ) : null}
          {resolvedHeaderTitle ? <h2 className={headerTitleClassName}>{resolvedHeaderTitle}</h2> : null}
        </div>
        {headerAction ? <div className="shrink-0">{headerAction}</div> : null}
      </header>

      {panelContent ? (
        <div className={isMobileLayout ? 'shrink-0 px-3 pt-2' : 'shrink-0 px-4 pt-3 sm:px-5'}>
          {panelContent}
        </div>
      ) : null}

      <div
        className={paperFrameClassName}
        style={{
          backgroundImage: isMobileLayout
            ? 'repeating-linear-gradient(180deg, rgba(255, 250, 240, 0.92) 0px, rgba(255, 250, 240, 0.92) 35px, rgba(203, 171, 120, 0.18) 36px, rgba(255, 250, 240, 0.94) 37px), linear-gradient(180deg, rgba(255, 249, 236, 0.98), rgba(248, 238, 211, 0.96))'
            : 'repeating-linear-gradient(180deg, rgba(255, 250, 240, 0.92) 0px, rgba(255, 250, 240, 0.92) 31px, rgba(194, 162, 114, 0.22) 32px, rgba(255, 250, 240, 0.94) 33px), linear-gradient(180deg, rgba(255, 249, 236, 0.98), rgba(248, 238, 211, 0.96))',
        }}
      >
        <div
          className={`absolute h-px bg-[linear-gradient(90deg,transparent,rgba(169,128,70,0.55),transparent)] ${
            isMobileLayout ? 'inset-x-3 top-2' : 'inset-x-4 top-3 sm:inset-x-5'
          }`}
        />

        <div className={paperScrollClassName} data-paper-scroll="lined" data-testid="chat-scroll-region">
          {threadTopContent ? <div className="mb-3">{threadTopContent}</div> : null}

          {!messages.length && !isLoading ? (
            <article className="max-w-xl border-l-2 border-dashed border-[#b9ceae] bg-[repeating-linear-gradient(0deg,rgba(111,104,82,0.02)_0px,rgba(111,104,82,0.02)_1px,transparent_1px,transparent_9px),rgba(242,239,226,0.66)] px-4 py-4 text-ink/78">
              <p className="text-sm font-semibold text-moss">这里会记录你和汤探的推理过程。</p>
              <p className="mt-2 text-sm leading-6 text-ink/72">
                直接输入问题，或者用一句完整推理尝试结案。
              </p>
            </article>
          ) : null}

          <div className="space-y-2.5">
            {messages.map((message) => (
              <Message key={message.id} message={message} />
            ))}
          </div>

          {isLoading ? (
            <article className="mt-3 flex items-start justify-start gap-3">
              <ChatRoleAvatar label="汤探头像" role="assistant" />
              <div className="max-w-[80%] rounded-[12px] border-l-[3px] border-[#d8be8c]/70 bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.02)_0px,rgba(120,88,42,0.02)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,250,242,0.85),rgba(248,238,219,0.82))] px-4 py-3 text-ink">
                <p className="text-sm leading-6">思考中...</p>
              </div>
            </article>
          ) : null}

          <div ref={bottomRef} />
        </div>

      </div>

      <footer className={footerClassName} data-testid="chat-input-note">
        {errorMessage ? (
          <p className="mb-3 rounded-[16px] border border-[#c98869]/30 bg-[#f6e1d4] px-4 py-3 text-sm leading-6 text-[#7d4126]">
            {errorMessage}
          </p>
        ) : null}

        {footerTopContent ? <div className="mb-2.5">{footerTopContent}</div> : null}

        <div className={inputRowClassName}>
          <textarea
            className={`flex-1 resize-none bg-transparent px-0 py-1.5 text-sm leading-5 text-ink outline-none placeholder:text-ink/42 disabled:cursor-not-allowed disabled:opacity-60 ${
              isMobileLayout ? 'min-h-[38px] max-h-[58px]' : 'min-h-[48px] max-h-[72px]'
            }`}
            disabled={inputLocked}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()

                if (isComposing || event.nativeEvent.isComposing) {
                  return
                }

                handleSubmit()
              }
            }}
            onCompositionEnd={() => setIsComposing(false)}
            onCompositionStart={() => setIsComposing(true)}
            placeholder={placeholder}
            value={draft}
          />
          <button
            className={`${mysteryTheme.primaryButton} ${isMobileLayout ? 'min-w-[68px] px-3 py-2 text-sm' : 'min-w-[96px]'} shrink-0 disabled:cursor-not-allowed disabled:opacity-50`}
            disabled={inputLocked || !draft.trim() || isLoading}
            onClick={handleSubmit}
            type="button"
          >
            {buttonLabel}
          </button>
        </div>
      </footer>

      {guidePlan ? (
        <section
          className={`pointer-events-none absolute z-30 ${
            isMobileLayout ? 'inset-x-4 bottom-[5.35rem]' : 'inset-x-4 bottom-3 sm:inset-x-5'
          }`}
          data-testid="guide-overlay"
        >
          <div
            className={`pointer-events-auto shadow-[0_12px_24px_rgba(75,52,28,0.12)] ${
              isMobileLayout
                ? 'mx-auto max-w-[19.75rem] rounded-[18px] border-l-[4px] border-[#a8c39f] bg-[repeating-linear-gradient(0deg,rgba(90,114,80,0.025)_0px,rgba(90,114,80,0.025)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(228,240,220,0.96),rgba(205,228,196,0.92))] px-3 py-3'
                : 'rounded-[18px] border-l-[4px] border-[#a8c39f] bg-[repeating-linear-gradient(0deg,rgba(90,114,80,0.025)_0px,rgba(90,114,80,0.025)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(228,240,220,0.94),rgba(205,228,196,0.9))] px-4 py-4'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <p className={`${isMobileLayout ? 'text-[0.98rem]' : 'text-sm'} font-semibold tracking-[0.12em] text-[#45614a]`}>
                新手引导
              </p>
              <p className="text-xs font-semibold text-[#45614a]/80">
                第 {guidePlan.step} 步 / 共 {guidePlan.totalSteps} 步
              </p>
            </div>

            <p className={`${isMobileLayout ? 'mt-2 text-[0.98rem] leading-6' : 'mt-3 text-base'} font-semibold text-ink`}>
              {guidePlan.title}
            </p>

            <button
              aria-label={guidePlan.suggestion.label}
              className={`block w-full rounded-[14px] border text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                guideFocus === 'suggestion'
                  ? 'border-[#c78a2f] bg-[repeating-linear-gradient(0deg,rgba(130,94,35,0.03)_0px,rgba(130,94,35,0.03)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,250,239,1),rgba(248,232,191,0.98))] shadow-[0_0_0_2px_rgba(199,138,47,0.22),0_14px_24px_rgba(75,52,28,0.14),inset_0_1px_0_rgba(255,255,255,0.78)]'
                  : 'border-[#d9ae5e] bg-[repeating-linear-gradient(0deg,rgba(130,94,35,0.025)_0px,rgba(130,94,35,0.025)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,250,239,0.98),rgba(248,232,191,0.95))] shadow-[0_10px_18px_rgba(75,52,28,0.1),inset_0_1px_0_rgba(255,255,255,0.75)] hover:-translate-y-px hover:border-[#c78a2f] hover:shadow-[0_14px_24px_rgba(75,52,28,0.14),inset_0_1px_0_rgba(255,255,255,0.78)]'
              } ${isMobileLayout ? 'mt-2.5 px-3 py-2.5' : 'mt-3 px-4 py-3'}`}
              data-guide-focus={guideFocus === 'suggestion' ? 'active' : 'idle'}
              data-testid="guide-suggestion-button"
              disabled={isLoading}
              onClick={() => onGuideSuggestion(guidePlan.suggestion)}
              type="button"
            >
              <span
                className={`inline-flex rounded-full border border-[#d8b36d] bg-white/88 font-semibold tracking-[0.12em] text-[#8c6321] shadow-[0_2px_4px_rgba(75,52,28,0.06)] ${
                  isMobileLayout ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
                }`}
              >
                点击继续
              </span>
              <span className={`block font-semibold leading-6 text-ink ${isMobileLayout ? 'mt-1.5 text-[1rem]' : 'mt-2 text-base'}`}>
                {guidePlan.suggestion.label}
              </span>
            </button>
          </div>
        </section>
      ) : null}
    </section>
  )
}

export default ChatBox

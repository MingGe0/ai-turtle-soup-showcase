import type { ChatMessage } from '../types/game'
import ChatRoleAvatar from './ChatRoleAvatar'

type MessageProps = {
  message: ChatMessage
}

function Message({ message }: MessageProps) {
  const isUser = message.role === 'user'

  return (
    <article className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser ? (
        <ChatRoleAvatar label="汤探头像" role="assistant" />
      ) : null}

      <div
        className={`max-w-[80%] rounded-[12px] border-l-[3px] px-4 py-2.5 ${
          isUser
            ? 'border-[#d3a65f] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.025)_0px,rgba(120,88,42,0.025)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(245,225,184,0.74),rgba(239,214,163,0.76))] text-[#3c2b1d]'
            : 'border-[#c4a980] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.02)_0px,rgba(120,88,42,0.02)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,250,242,0.84),rgba(249,239,220,0.82))] text-ink'
        }`}
      >
        <p className="text-sm leading-6">{message.content}</p>
      </div>

      {isUser ? (
        <ChatRoleAvatar label="玩家头像" role="user" />
      ) : null}
    </article>
  )
}

export default Message

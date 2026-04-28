import femaleAvatarImage from '../assets/chat-avatar-user.png'
import maleAvatarImage from '../assets/chat-avatar-ai.png'

type ChatRoleAvatarProps = {
  label: string
  role: 'assistant' | 'user'
}

function ChatRoleAvatar({ label, role }: ChatRoleAvatarProps) {
  const imageSource = role === 'assistant' ? femaleAvatarImage : maleAvatarImage

  return (
    <div
      aria-label={label}
      className="h-10 w-10 shrink-0 overflow-hidden rounded-full"
      role="img"
    >
      <img
        alt=""
        aria-hidden="true"
        className="h-full w-full object-cover object-center drop-shadow-[0_3px_6px_rgba(66,40,23,0.12)]"
        data-testid={`chat-role-avatar-image-${role}`}
        src={imageSource}
      />
    </div>
  )
}

export default ChatRoleAvatar

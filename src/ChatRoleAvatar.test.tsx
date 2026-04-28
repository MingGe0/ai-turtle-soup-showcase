import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import ChatRoleAvatar from './components/ChatRoleAvatar'

describe('ChatRoleAvatar', () => {
  it('renders centered circular png avatars for both assistant and user roles', () => {
    render(
      <div>
        <ChatRoleAvatar label="汤探头像" role="assistant" />
        <ChatRoleAvatar label="玩家头像" role="user" />
      </div>,
    )

    expect(screen.getByLabelText('汤探头像')).toHaveClass('rounded-full')
    expect(screen.getByTestId('chat-role-avatar-image-assistant')).toHaveClass('object-cover')
    expect(screen.getByTestId('chat-role-avatar-image-user')).toHaveClass('object-cover')
  })
})

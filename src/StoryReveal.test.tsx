import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import StoryReveal from './components/StoryReveal'

describe('StoryReveal', () => {
  it('renders the reveal panels from surface, solution, and key points only', () => {
    render(
      <StoryReveal
        keyPoints={['关键线索一', '关键线索二', '关键线索三']}
        solution="这是真相正文。"
        surface="这是题面。"
        unlockedKeyPointCount={1}
      />,
    )

    expect(screen.getByTestId('storyboard-strip-list')).toBeInTheDocument()
    expect(screen.getByTestId('truth-article')).toBeInTheDocument()
    expect(screen.getByText('这是题面。')).toBeInTheDocument()
    expect(screen.getAllByText('这是真相正文。')).toHaveLength(2)
    expect(screen.getByText('关键线索一')).toBeInTheDocument()
    expect(screen.getByText('关键线索二')).toBeInTheDocument()
    expect(screen.getByText('关键线索三')).toBeInTheDocument()
    expect(screen.getByTestId('storyboard-keypoint-progress')).toHaveTextContent('本局已触达 1/3')
  })
})

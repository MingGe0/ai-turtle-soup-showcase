import { Link } from 'react-router-dom'
import { mysteryTheme } from '../styles/mysteryTheme'
import type { CaseCard, Difficulty } from '../types/game'

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: '入门',
  medium: '标准',
  hard: '进阶',
}

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  easy: 'border-[#8ebfb6] bg-[#e2f2ed] text-[#305f58]',
  medium: 'border-[#c98869] bg-[#f6e1d4] text-[#7d4126]',
  hard: 'border-[#7e6a96] bg-[#ece5f7] text-[#4b3d63]',
}

type GameCardProps = {
  story: CaseCard
  variant?: 'default' | 'compact'
}

function GameCard({ story, variant = 'default' }: GameCardProps) {
  const isCompact = variant === 'compact'

  return (
    <Link
      aria-label={story.title}
      className={`group flex h-full flex-col justify-between rounded-[12px] border-l-[4px] border-[rgba(77,57,40,0.48)] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.028)_0px,rgba(120,88,42,0.028)_1px,transparent_1px,transparent_9px),linear-gradient(180deg,rgba(255,252,246,0.92),rgba(245,234,210,0.9))] shadow-[0_4px_10px_rgba(66,40,23,0.05)] transition duration-200 hover:-translate-y-px ${
        isCompact ? 'min-h-[10.5rem] p-3.5' : 'p-5'
      }`}
      data-card-variant={variant}
      to={`/game/${story.caseId}`}
    >
      <div className={isCompact ? 'space-y-2.5' : 'space-y-4'}>
        <div className={isCompact ? 'flex items-start justify-between gap-2.5' : 'flex items-start justify-between gap-3'}>
          <h3
            className={`font-semibold text-ink transition group-hover:text-amber ${
              isCompact ? 'text-[1.12rem] leading-6' : 'text-xl'
            }`}
          >
            {story.title}
          </h3>
          <span
            className={`${mysteryTheme.compactPill} shrink-0 ${isCompact ? 'px-2.5 py-1 text-[0.72rem]' : ''} ${
              DIFFICULTY_STYLES[story.difficulty]
            }`}
          >
            {DIFFICULTY_LABELS[story.difficulty]}
          </span>
        </div>
        <p className={`${isCompact ? 'line-clamp-3 text-[0.9rem] leading-7' : 'line-clamp-3 text-sm leading-7'} text-ink/75`}>
          {story.surface}
        </p>
      </div>

      <div className={isCompact ? 'mt-3 space-y-2.5' : 'mt-5 space-y-4'}>
        <div className={isCompact ? 'flex flex-wrap gap-1.5' : 'flex flex-wrap gap-2'}>
          {story.tags.map((tag) => (
            <span
              key={tag}
              className={`${mysteryTheme.compactPill} border-moss/20 bg-moss/8 text-moss shadow-none ${
                isCompact ? 'px-2.5 py-1 text-[0.72rem]' : ''
              }`}
            >
              {tag}
            </span>
          ))}
        </div>
        <div className={`flex items-center justify-between text-ink/70 ${isCompact ? 'text-[0.88rem]' : 'text-sm'}`}>
          <span>{story.estimatedMinutes} 分钟</span>
          <span className="font-medium text-amber">点击开始推理</span>
        </div>
      </div>
    </Link>
  )
}

export default GameCard

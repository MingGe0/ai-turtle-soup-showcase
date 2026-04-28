import { mysteryTheme } from '../styles/mysteryTheme'
import type { ResultReview } from '../types/game'

type ReviewNotebookProps = {
  caseTitle: string
  endingLabel: string
  actualDurationLabel: string
  hintUsageCount: number
  questionCount: number
  summary: ResultReview
  keyPoints: string[]
  unlockedKeyPointCount: number
  isLoading: boolean
  fallbackUsed: boolean
  layoutMode?: 'desktop' | 'mobile'
}

function ReviewNotebook({
  caseTitle,
  endingLabel,
  actualDurationLabel,
  hintUsageCount,
  questionCount,
  summary,
  keyPoints,
  unlockedKeyPointCount,
  isLoading,
  fallbackUsed,
  layoutMode = 'desktop',
}: ReviewNotebookProps) {
  const isMobileLayout = layoutMode === 'mobile'
  const statRows = [
    { label: '提问次数', value: `${questionCount}` },
    { label: '使用提示', value: `${hintUsageCount}` },
    { label: '结果', value: endingLabel },
    { label: '游戏时长', value: actualDurationLabel },
  ]

  if (isMobileLayout) {
    return (
      <article className={`flex h-full flex-col px-3 py-3 ${mysteryTheme.deskPaperStrong}`}>
        <div className="flex h-full min-h-0 flex-col px-3 py-3 text-ink">
          <div className="flex items-start justify-between gap-3 border-b border-[#dcc6a0] pb-3">
            <div>
              <p className={mysteryTheme.sectionEyebrow}>侦探卷宗</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8c6321]">结案卷宗</p>
              <p className="mt-1 text-sm font-semibold text-ink">{caseTitle}</p>
            </div>
          </div>

          <div className="mt-3 space-y-2 text-[0.98rem] leading-7 text-ink/88" data-testid="review-ledger-list">
            {statRows.slice(0, 3).map((row) => (
              <p key={row.label}>
                · {row.label}：{row.value}
              </p>
            ))}
          </div>

          {(isLoading || fallbackUsed) && (
            <div className="mt-3 space-y-2">
              {isLoading ? (
                <p className="text-sm leading-6 text-ink/72">正在整理这局的推理回顾...</p>
              ) : null}
              {fallbackUsed ? (
                <p className="text-sm leading-6 text-ink/72">当前展示的是本地回顾版本。</p>
              ) : null}
            </div>
          )}

          <section className="mt-4" data-testid="review-keypoint-section">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-ink">关键推理点</h3>
              {keyPoints.length > 0 ? (
                <span
                  className={`${mysteryTheme.compactPill} border-[#d9c2a1] bg-[rgba(255,249,238,0.76)] px-3 py-1 text-[0.72rem] font-medium text-ink/72`}
                  data-testid="review-keypoint-progress"
                >
                  本局已触达 {unlockedKeyPointCount}/{keyPoints.length}
                </span>
              ) : null}
            </div>
            <ul className="mt-2.5 space-y-2 text-[0.98rem] leading-7 text-ink/88">
              {keyPoints.map((point) => (
                <li key={point}>· {point}</li>
              ))}
            </ul>
          </section>

          {!keyPoints.length && summary.summary ? (
            <p className="mt-3 text-sm leading-6 text-ink/72">{summary.summary}</p>
          ) : null}
        </div>
      </article>
    )
  }

  return (
    <article className={`flex h-full flex-col px-3 py-3 sm:px-4 sm:py-4 ${mysteryTheme.deskPaperStrong}`}>
      <div className="flex h-full min-h-0 flex-col px-3 py-3 text-ink sm:px-4 sm:py-4">
        <div className="flex flex-col gap-2.5 border-b border-[#dcc6a0] pb-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className={mysteryTheme.sectionEyebrow}>侦探卷宗</p>
            <h2 className="mt-1.5 font-display text-[2rem] leading-none text-ink">本局回顾</h2>
          </div>
          <div className="max-w-[18rem] border-l-2 border-[#cfa86e] pl-3 text-sm text-ink/75">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8c6321]">结案卷宗</p>
            <p className="mt-0.5 text-[1.05rem] font-semibold leading-6 text-ink">{caseTitle}</p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {isLoading ? (
            <p className="border-l-2 border-dashed border-[#c7aa79] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.025)_0px,rgba(120,88,42,0.025)_1px,transparent_1px,transparent_9px),rgba(255,249,237,0.56)] px-4 py-3 text-sm text-ink/75">
              正在整理这局的推理回顾...
            </p>
          ) : null}

          {fallbackUsed ? (
            <p className="border-l-2 border-[#c9b084] bg-[repeating-linear-gradient(0deg,rgba(120,88,42,0.025)_0px,rgba(120,88,42,0.025)_1px,transparent_1px,transparent_9px),rgba(255,249,237,0.56)] px-4 py-3 text-sm text-ink/75">
              当前展示的是本地回顾版本。
            </p>
          ) : null}
        </div>

        <section className="mt-3 border-y border-[#dcc6a0] px-1 py-3" data-testid="review-ledger">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-ink">本局结果</h3>
            <span
              className={`${mysteryTheme.compactPill} border-[#c98869]/35 bg-[repeating-linear-gradient(0deg,rgba(125,65,38,0.02)_0px,rgba(125,65,38,0.02)_1px,transparent_1px,transparent_9px),rgba(247,226,213,0.75)] text-[#7d4126]`}
            >
              {endingLabel}
            </span>
          </div>

          <div className="mt-4" data-testid="review-ledger-list">
            <dl className="flex flex-wrap gap-2.5" data-testid="review-compact-stats">
              {statRows.map((row, index) => (
                <div
                  className={`w-[13.6rem] rounded-[14px] border border-[#dec7a1] bg-[rgba(255,250,240,0.74)] px-3 py-3 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] ${index % 2 === 1 ? 'ml-2' : ''}`}
                  key={row.label}
                >
                  <div className="flex min-h-[2.25rem] items-center justify-between gap-3">
                    <dt className="text-[0.95rem] font-semibold leading-6 text-[#8c6321]">{row.label}</dt>
                    <dd className="text-[1.05rem] font-semibold leading-6 text-ink">{row.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="mt-3 border-b border-[#dcc6a0] pb-3">
          <h3 className="text-sm font-semibold text-ink">摘要</h3>
          <p className="mt-2 text-sm leading-[1.65rem] text-ink/85">{summary.summary}</p>
        </section>

        <section className="mt-3 min-h-0 flex-1" data-testid="review-keypoint-section">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-ink">关键推理点</h3>
            {keyPoints.length > 0 ? (
              <span
                className={`${mysteryTheme.compactPill} border-[#d9c2a1] bg-[rgba(255,249,238,0.76)] px-3 py-1 text-[0.72rem] font-medium text-ink/72`}
                data-testid="review-keypoint-progress"
              >
                本局已触达 {unlockedKeyPointCount}/{keyPoints.length}
              </span>
            ) : null}
          </div>
          <ul className="mt-2.5 divide-y divide-[#e0ceb0] text-sm leading-6 text-ink/80">
            {keyPoints.map((point, index) => {
              const touched = index < unlockedKeyPointCount

              return (
                <li className="flex gap-2.5 px-1.5 py-2.5" key={point}>
                  <span
                    className={`${mysteryTheme.compactPill} mt-0.5 flex h-6 w-6 shrink-0 px-0 ${
                      touched
                        ? 'border-[#c98869]/45 bg-[rgba(247,226,213,0.78)] text-[#7d4126]'
                        : 'border-[#d9c2a1] text-ink'
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className={touched ? 'font-medium text-ink' : 'pt-0.5'}>{point}</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </article>
  )
}

export default ReviewNotebook

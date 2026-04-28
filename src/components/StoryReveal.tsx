import { mysteryTheme } from '../styles/mysteryTheme'

type StoryRevealProps = {
  caseTitle?: string
  surface: string
  solution: string
  keyPoints: string[]
  unlockedKeyPointCount: number
  layoutMode?: 'desktop' | 'mobile'
}

function StoryReveal({
  caseTitle,
  surface,
  solution,
  keyPoints,
  unlockedKeyPointCount,
  layoutMode = 'desktop',
}: StoryRevealProps) {
  const isMobileLayout = layoutMode === 'mobile'
  const clueProgressLabel =
    keyPoints.length > 0 ? `本局已触达 ${unlockedKeyPointCount}/${keyPoints.length}` : null

  const storyboardPanels = [
    {
      step: '第一格',
      title: '回到汤面',
      content: surface,
      accentClassName:
        'border-[#d9b77a] bg-[linear-gradient(180deg,rgba(255,248,231,0.96),rgba(250,235,202,0.88))]',
      kind: 'surface' as const,
    },
    {
      step: '第二格',
      title: '关键线索',
      accentClassName:
        'border-[#d0c1a2] bg-[linear-gradient(180deg,rgba(255,255,255,0.95),rgba(241,232,214,0.88))]',
      kind: 'clues' as const,
    },
    {
      step: '第三格',
      title: '真相揭晓',
      content: solution,
      accentClassName:
        'border-[#c98869] bg-[linear-gradient(180deg,rgba(253,242,232,0.96),rgba(244,220,203,0.92))]',
      kind: 'solution' as const,
    },
  ]

  return (
    <article
      className={`flex h-full flex-col ${isMobileLayout ? 'px-3 py-3' : 'px-4 py-4 sm:px-5 sm:py-5'} ${mysteryTheme.deskPaper}`}
    >
      <div
        className={`flex h-full flex-col text-ink ${isMobileLayout ? 'px-3 py-3' : 'px-4 py-4 sm:px-5 sm:py-5'}`}
      >
        <div
          className={`flex flex-col gap-3 border-b border-[#dcc6a0] ${
            isMobileLayout ? 'pb-3' : 'pb-4 sm:flex-row sm:items-end sm:justify-between'
          }`}
        >
          <div>
            <p className={mysteryTheme.mossEyebrow}>{isMobileLayout ? '真相档案' : '分镜揭晓'}</p>
            <h2
              className={`mt-2 font-display leading-none text-ink ${isMobileLayout ? 'text-[1.9rem]' : 'text-[2.2rem]'}`}
            >
              {isMobileLayout ? caseTitle ?? '真相档案' : '真相档案'}
            </h2>
          </div>
        </div>

        {!isMobileLayout ? (
          <section className="mt-4 grid gap-3 md:grid-cols-3" data-testid="storyboard-strip-list">
            {storyboardPanels.map((panel) => (
              <article
                className={`rounded-[8px] border-l-[4px] px-4 py-3 shadow-[0_4px_10px_rgba(66,40,23,0.04)] ${panel.accentClassName}`}
                key={panel.step}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-ink/55">
                  {panel.step}
                </p>
                <h3 className="mt-1.5 text-[1.35rem] font-semibold leading-6 text-ink">{panel.title}</h3>

                {panel.kind === 'clues' ? (
                  <>
                    {clueProgressLabel ? (
                      <p
                        className="mt-2 inline-flex rounded-full border border-[#d9c2a1] bg-[rgba(255,249,238,0.76)] px-2.5 py-1 text-[0.72rem] font-medium text-ink/72"
                        data-testid="storyboard-keypoint-progress"
                      >
                        {clueProgressLabel}
                      </p>
                    ) : null}
                    <div className="mt-2 space-y-1.5 text-sm leading-6 text-ink/80">
                      {keyPoints.map((point, index) => (
                        <p className={index < unlockedKeyPointCount ? 'font-medium text-ink' : ''} key={point}>
                          {point}
                          {index < unlockedKeyPointCount ? (
                            <span
                              className="ml-2 inline-flex translate-y-[-1px] rotate-[6deg] items-center justify-center rounded-[999px] border border-[#a64638] bg-[linear-gradient(180deg,rgba(201,94,82,0.96),rgba(160,55,44,0.94))] px-2 py-[0.08rem] text-[0.6rem] font-semibold tracking-[0.08em] text-[#fff7f2] shadow-[0_3px_8px_rgba(120,32,22,0.18)] align-middle"
                              data-testid="storyboard-keypoint-status"
                            >
                              已触达
                            </span>
                          ) : null}
                        </p>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="mt-2 line-clamp-4 text-sm leading-6 text-ink/80">{panel.content}</p>
                )}
              </article>
            ))}
          </section>
        ) : null}

        <section
          className={`px-1 ${isMobileLayout ? 'mt-3' : 'mt-4 border-t border-[#dcc6a0] pt-4'}`}
          data-testid="truth-article"
        >
          <h3 className="text-sm font-semibold text-ink">真相正文</h3>
          <p
            className={`${
              isMobileLayout ? 'mt-2 text-[0.98rem] leading-7 text-ink/88' : 'mt-2.5 text-sm leading-7 text-ink/82'
            }`}
          >
            {solution}
          </p>
        </section>
      </div>
    </article>
  )
}

export default StoryReveal

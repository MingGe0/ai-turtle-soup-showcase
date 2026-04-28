import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type PageFrameProps = {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
  lockViewport?: boolean
  compactHeader?: boolean
}

function PageFrame({
  eyebrow,
  title,
  description,
  children,
  lockViewport = false,
  compactHeader = false,
}: PageFrameProps) {
  const rootClassName = lockViewport
    ? 'h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(232,168,73,0.18),_transparent_30%),linear-gradient(180deg,_#f8ecd4_0%,_#ead7b4_100%)] px-4 py-6 text-walnut sm:px-6 lg:px-10'
    : 'min-h-screen bg-[radial-gradient(circle_at_top,_rgba(232,168,73,0.18),_transparent_30%),linear-gradient(180deg,_#f8ecd4_0%,_#ead7b4_100%)] px-4 py-6 text-walnut sm:px-6 lg:px-10'

  const shellClassName = lockViewport
    ? 'mx-auto flex h-full w-full max-w-6xl flex-col gap-6'
    : 'mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col gap-6'

  const mainClassName = lockViewport
    ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
    : 'flex min-h-0 flex-1 flex-col'

  const headerClassName = compactHeader
    ? 'rounded-[24px] border-2 border-[rgba(77,57,40,0.55)] bg-parchment/95 px-5 py-3 shadow-[8px_8px_0_0_rgba(77,57,40,0.22)]'
    : 'rounded-[28px] border-2 border-[rgba(77,57,40,0.55)] bg-parchment/95 px-6 py-5 shadow-[8px_8px_0_0_rgba(77,57,40,0.22)]'

  return (
    <div className={rootClassName} data-testid="page-frame-root">
      <div className={shellClassName}>
        <header className={headerClassName}>
          <div
            className={`flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
              compactHeader ? 'md:gap-4' : 'md:gap-6'
            }`}
          >
            <div className={compactHeader ? 'space-y-1' : 'space-y-2'}>
              {compactHeader ? null : (
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-moss">
                  {eyebrow}
                </p>
              )}
              <div className={compactHeader ? 'space-y-1' : 'space-y-2'}>
                <h1
                  className={`font-display text-ink ${
                    compactHeader ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'
                  }`}
                >
                  {title}
                </h1>
                {compactHeader ? null : (
                  <p className="max-w-3xl text-sm leading-7 text-ink/80 sm:text-base">
                    {description}
                  </p>
                )}
              </div>
            </div>
            <nav className="flex flex-wrap gap-3 text-sm font-medium">
              <Link
                className="rounded-full border border-ink/30 bg-white/60 px-4 py-2 transition hover:-translate-y-0.5 hover:border-amber hover:text-amber"
                to="/"
              >
                首页
              </Link>
              <Link
                className="rounded-full border border-ink/30 bg-white/60 px-4 py-2 transition hover:-translate-y-0.5 hover:border-amber hover:text-amber"
                to="/game/case-last-letter?guide=1"
              >
                新手首局
              </Link>
            </nav>
          </div>
        </header>
        <main className={mainClassName} data-testid="page-frame-main">
          {children}
        </main>
      </div>
    </div>
  )
}

export default PageFrame

export type AnalyticsEventName =
  | 'page_view'
  | 'game_start'
  | 'message_send'
  | 'hint_used'
  | 'game_end'
  | 'next_game'
  | 'guide_complete'

type AnalyticsPayload = Record<string, unknown>

export type AnalyticsEventRecord = {
  name: AnalyticsEventName
  payload: AnalyticsPayload
  timestamp: number
}

declare global {
  interface Window {
    __AI_TURTLE_SOUP_ANALYTICS__?: AnalyticsEventRecord[]
  }
}

function getDeviceType() {
  if (typeof window === 'undefined') {
    return 'unknown'
  }

  return window.innerWidth <= 768 ? 'mobile' : 'pc'
}

function getBrowserName() {
  if (typeof navigator === 'undefined') {
    return 'unknown'
  }

  const userAgent = navigator.userAgent.toLowerCase()

  if (userAgent.includes('edg')) {
    return 'edge'
  }

  if (userAgent.includes('firefox')) {
    return 'firefox'
  }

  if (userAgent.includes('safari') && !userAgent.includes('chrome')) {
    return 'safari'
  }

  if (userAgent.includes('chrome')) {
    return 'chrome'
  }

  return 'unknown'
}

function getBaseContext() {
  if (typeof window === 'undefined') {
    return {}
  }

  return {
    device_type: getDeviceType(),
    browser: getBrowserName(),
    screen_width: window.innerWidth,
  }
}

export function trackEvent(name: AnalyticsEventName, payload: AnalyticsPayload = {}) {
  if (typeof window === 'undefined') {
    return
  }

  const record: AnalyticsEventRecord = {
    name,
    payload: {
      ...getBaseContext(),
      ...payload,
    },
    timestamp: Date.now(),
  }

  if (!window.__AI_TURTLE_SOUP_ANALYTICS__) {
    window.__AI_TURTLE_SOUP_ANALYTICS__ = []
  }

  window.__AI_TURTLE_SOUP_ANALYTICS__.push(record)
  window.dispatchEvent(
    new CustomEvent<AnalyticsEventRecord>('ai-turtle-soup:analytics', {
      detail: record,
    }),
  )
}

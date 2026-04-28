import { beforeEach, describe, expect, it } from 'vitest'
import { trackEvent } from './analytics'

describe('analytics', () => {
  beforeEach(() => {
    Reflect.deleteProperty(window, '__AI_TURTLE_SOUP_ANALYTICS__')
  })

  it('stores tracked events locally without making network requests', () => {
    const receivedEvents: Array<Event> = []

    window.addEventListener('ai-turtle-soup:analytics', (event) => {
      receivedEvents.push(event)
    })

    trackEvent('page_view', {
      pageName: 'home',
    })

    const eventQueue = (
      window as Window & {
        __AI_TURTLE_SOUP_ANALYTICS__?: Array<Record<string, unknown>>
      }
    ).__AI_TURTLE_SOUP_ANALYTICS__

    expect(eventQueue).toHaveLength(1)
    expect(eventQueue?.[0]).toMatchObject({
      name: 'page_view',
      payload: {
        pageName: 'home',
      },
    })
    expect(receivedEvents).toHaveLength(1)
  })
})

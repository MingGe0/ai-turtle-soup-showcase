// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpAiProvider } from './ai-provider'

describe('HttpAiProvider', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('aborts the request when the configured timeout is reached', async () => {
    vi.useFakeTimers()

    const fetchMock = vi.fn((_input, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new Error('request aborted', { cause: { name: 'AbortError' } }))
        })
      })
    })

    vi.stubGlobal('fetch', fetchMock)

    const provider = new HttpAiProvider({
      apiKey: 'test-key',
      baseUrl: 'https://example.com',
      model: 'test-model',
      timeoutMs: 50,
    })

    const completionPromise = provider.complete({
      systemPrompt: 'system',
      userPrompt: 'user',
    })
    const rejectionExpectation = expect(completionPromise).rejects.toThrow(
      'AI 响应超时，请稍后再试。',
    )

    await vi.advanceTimersByTimeAsync(51)

    await rejectionExpectation
  })

  it('uses the configured timeout value when scheduling aborts', async () => {
    vi.useFakeTimers()

    const fetchMock = vi.fn(() => new Promise(() => {}))
    vi.stubGlobal('fetch', fetchMock)

    const provider = new HttpAiProvider({
      apiKey: 'test-key',
      baseUrl: 'https://example.com',
      model: 'test-model',
      timeoutMs: 1234,
    })

    void provider.complete({
      systemPrompt: 'system',
      userPrompt: 'user',
    })

    expect(vi.getTimerCount()).toBe(1)
    await vi.advanceTimersByTimeAsync(1233)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

export type CompletionParams = {
  systemPrompt: string
  userPrompt: string
}

export interface AiProvider {
  complete(params: CompletionParams): Promise<string>
}

function isAbortError(error: unknown) {
  if (error instanceof DOMException) {
    return error.name === 'AbortError'
  }

  if (typeof error !== 'object' || error === null) {
    return false
  }

  if ('name' in error && error.name === 'AbortError') {
    return true
  }

  if (
    'cause' in error &&
    typeof error.cause === 'object' &&
    error.cause !== null &&
    'name' in error.cause &&
    error.cause.name === 'AbortError'
  ) {
    return true
  }

  return false
}

export class HttpAiProvider implements AiProvider {
  constructor(
    private readonly config: {
      apiKey: string
      baseUrl: string
      model: string
      timeoutMs: number
    },
  ) {}

  async complete(params: CompletionParams) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs)

    try {
      const normalizedBaseUrl = this.config.baseUrl.replace(/\/+$/, '')
      const endpoint = normalizedBaseUrl.endsWith('/chat/completions')
        ? normalizedBaseUrl
        : `${normalizedBaseUrl}/chat/completions`

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          temperature: 0,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        }),
        signal: controller.signal,
      })

      if (!response.ok) {
        throw new Error(`AI 请求失败：${response.status}`)
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      const content = payload.choices?.[0]?.message?.content?.trim()

      if (!content) {
        throw new Error('AI 返回了空内容，请稍后再试。')
      }

      return content
    } catch (error) {
      if (isAbortError(error)) {
        throw new Error('AI 响应超时，请稍后再试。')
      }

      throw error
    } finally {
      clearTimeout(timeoutId)
    }
  }
}

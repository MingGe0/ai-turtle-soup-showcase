// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadServerEnvFiles, readServerEnv } from './env'

describe('readServerEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    delete process.env.AI_API_KEY
    delete process.env.AI_API_BASE_URL
    delete process.env.AI_API_MODEL
    delete process.env.AI_TIMEOUT_MS
    delete process.env.RATE_LIMIT_WINDOW_MS
    delete process.env.RATE_LIMIT_MAX_REQUESTS
    delete process.env.SESSION_RETENTION_DAYS
  })

  it('reads only AI_* model settings from the server environment', () => {
    vi.stubEnv('AI_API_KEY', 'server-key')
    vi.stubEnv('AI_API_BASE_URL', 'https://example.com')
    vi.stubEnv('AI_API_MODEL', 'server-model')
    vi.stubEnv('VITE_API_KEY', 'client-key')
    vi.stubEnv('VITE_API_BASE_URL', 'https://client.example.com')
    vi.stubEnv('VITE_API_MODEL', 'client-model')

    const env = readServerEnv()

    expect(env.apiKey).toBe('server-key')
    expect(env.baseUrl).toBe('https://example.com')
    expect(env.model).toBe('server-model')
  })

  it('does not fall back to VITE_* secrets when server env is missing', () => {
    vi.stubEnv('AI_API_KEY', '')
    vi.stubEnv('AI_API_BASE_URL', '')
    vi.stubEnv('AI_API_MODEL', '')
    vi.stubEnv('VITE_API_KEY', 'client-key')
    vi.stubEnv('VITE_API_BASE_URL', 'https://client.example.com')
    vi.stubEnv('VITE_API_MODEL', 'client-model')

    expect(() => readServerEnv()).toThrowError(/AI_API_KEY/)
  })

  it('loads AI_* settings from a local .env.local file for backend startup', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'ai-turtle-soup-env-'))

    try {
      writeFileSync(
        join(tempDir, '.env.local'),
        ['AI_API_KEY=server-key-from-file', 'AI_API_BASE_URL=https://example.com', 'AI_API_MODEL=file-model'].join('\n'),
        'utf8',
      )

      loadServerEnvFiles(tempDir)

      const env = readServerEnv()

      expect(env.apiKey).toBe('server-key-from-file')
      expect(env.baseUrl).toBe('https://example.com')
      expect(env.model).toBe('file-model')
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('uses a default session retention window and allows overriding it', () => {
    vi.stubEnv('AI_API_KEY', 'server-key')

    expect(readServerEnv().sessionRetentionDays).toBe(7)

    vi.stubEnv('SESSION_RETENTION_DAYS', '14')

    expect(readServerEnv().sessionRetentionDays).toBe(14)
  })

  it('uses a default AI timeout and allows overriding it', () => {
    vi.stubEnv('AI_API_KEY', 'server-key')

    expect(readServerEnv().aiTimeoutMs).toBe(20000)

    vi.stubEnv('AI_TIMEOUT_MS', '15000')

    expect(readServerEnv().aiTimeoutMs).toBe(15000)
  })

  it('uses default rate limit settings and allows overriding them', () => {
    vi.stubEnv('AI_API_KEY', 'server-key')

    expect(readServerEnv().rateLimitWindowMs).toBe(10000)
    expect(readServerEnv().rateLimitMaxRequests).toBe(30)

    vi.stubEnv('RATE_LIMIT_WINDOW_MS', '5000')
    vi.stubEnv('RATE_LIMIT_MAX_REQUESTS', '5')

    expect(readServerEnv().rateLimitWindowMs).toBe(5000)
    expect(readServerEnv().rateLimitMaxRequests).toBe(5)
  })
})

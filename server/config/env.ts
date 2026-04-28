import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export type ServerEnv = {
  port: number
  corsOrigin: string
  apiKey: string
  baseUrl: string
  model: string
  aiTimeoutMs: number
  rateLimitWindowMs: number
  rateLimitMaxRequests: number
  sessionStorePath: string
  sessionRetentionDays: number
}

type ReadServerEnvOptions = {
  requireAi?: boolean
}

function parseEnvFile(content: string) {
  const parsedEntries = new Map<string, string>()

  for (const rawLine of content.split(/\r?\n/u)) {
    const line = rawLine.trim()

    if (!line || line.startsWith('#')) {
      continue
    }

    const separatorIndex = line.indexOf('=')

    if (separatorIndex <= 0) {
      continue
    }

    const key = line.slice(0, separatorIndex).trim()
    const value = line.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, '')

    if (!key) {
      continue
    }

    parsedEntries.set(key, value)
  }

  return parsedEntries
}

export function loadServerEnvFiles(rootDir = process.cwd()) {
  const envFilePaths = [join(rootDir, '.env'), join(rootDir, '.env.local')]

  for (const envFilePath of envFilePaths) {
    if (!existsSync(envFilePath)) {
      continue
    }

    const parsedEntries = parseEnvFile(readFileSync(envFilePath, 'utf8'))

    for (const [key, value] of parsedEntries.entries()) {
      if (!process.env[key]) {
        process.env[key] = value
      }
    }
  }
}

export function readServerEnv(options?: ReadServerEnvOptions): ServerEnv {
  const apiKey = process.env.AI_API_KEY?.trim() || ''
  const requireAi = options?.requireAi ?? true

  if (requireAi && !apiKey) {
    throw new Error('Missing required server environment variable: AI_API_KEY')
  }

  return {
    port: Number(process.env.PORT || 3001),
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    apiKey,
    baseUrl: process.env.AI_API_BASE_URL || 'https://api.deepseek.com',
    model: process.env.AI_API_MODEL || 'deepseek-chat',
    aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS || 20000),
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 10000),
    rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 30),
    sessionStorePath:
      process.env.SESSION_STORE_PATH || join(process.cwd(), '.local-data', 'sessions.db'),
    sessionRetentionDays: Number(process.env.SESSION_RETENTION_DAYS || 7),
  }
}

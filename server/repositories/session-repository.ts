import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { GameSessionRecord } from '../types'

export interface SessionRepository {
  get(sessionId: string): GameSessionRecord | null
  save(session: GameSessionRecord): GameSessionRecord
  cleanupExpired(cutoffTimestamp: number): number
  close?(): void
}

export class InMemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, GameSessionRecord>()

  get(sessionId: string) {
    return this.sessions.get(sessionId) ?? null
  }

  save(session: GameSessionRecord) {
    this.sessions.set(session.sessionId, session)
    return session
  }

  cleanupExpired(cutoffTimestamp: number) {
    let deletedCount = 0

    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.updatedAt >= cutoffTimestamp) {
        continue
      }

      this.sessions.delete(sessionId)
      deletedCount += 1
    }

    return deletedCount
  }
}

export class FileSessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, GameSessionRecord>()

  constructor(private readonly storePath: string) {
    this.loadFromDisk()
  }

  get(sessionId: string) {
    return this.sessions.get(sessionId) ?? null
  }

  save(session: GameSessionRecord) {
    this.sessions.set(session.sessionId, session)
    this.persistToDisk()
    return session
  }

  cleanupExpired(cutoffTimestamp: number) {
    let deletedCount = 0

    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.updatedAt >= cutoffTimestamp) {
        continue
      }

      this.sessions.delete(sessionId)
      deletedCount += 1
    }

    if (deletedCount > 0) {
      this.persistToDisk()
    }

    return deletedCount
  }

  private loadFromDisk() {
    if (!existsSync(this.storePath)) {
      return
    }

    const rawValue = readFileSync(this.storePath, 'utf8')

    if (!rawValue.trim()) {
      return
    }

    const parsedValue = JSON.parse(rawValue) as GameSessionRecord[]

    for (const session of parsedValue) {
      this.sessions.set(session.sessionId, session)
    }
  }

  private persistToDisk() {
    mkdirSync(dirname(this.storePath), { recursive: true })
    writeFileSync(
      this.storePath,
      JSON.stringify([...this.sessions.values()], null, 2),
      'utf8',
    )
  }
}

export class SQLiteSessionRepository implements SessionRepository {
  private readonly database: DatabaseSync

  constructor(private readonly storePath: string) {
    mkdirSync(dirname(this.storePath), { recursive: true })
    this.database = new DatabaseSync(this.storePath)
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        session_id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `)
    this.ensureUpdatedAtColumn()
  }

  get(sessionId: string) {
    const row = this.database
      .prepare('SELECT payload FROM sessions WHERE session_id = ?')
      .get(sessionId) as { payload: string } | undefined

    if (!row) {
      return null
    }

    return JSON.parse(row.payload) as GameSessionRecord
  }

  save(session: GameSessionRecord) {
    this.database
      .prepare(
        `
          INSERT INTO sessions (session_id, payload, updated_at)
          VALUES (?, ?, ?)
          ON CONFLICT(session_id) DO UPDATE SET
            payload = excluded.payload,
            updated_at = excluded.updated_at
        `,
      )
      .run(session.sessionId, JSON.stringify(session), session.updatedAt)

    return session
  }

  cleanupExpired(cutoffTimestamp: number) {
    const result = this.database
      .prepare('DELETE FROM sessions WHERE updated_at < ?')
      .run(cutoffTimestamp)

    return Number(result.changes ?? 0)
  }

  close() {
    this.database.close()
  }

  private ensureUpdatedAtColumn() {
    const columns = this.database
      .prepare("PRAGMA table_info('sessions')")
      .all() as Array<{ name: string }>

    const hasUpdatedAtColumn = columns.some((column) => column.name === 'updated_at')

    if (!hasUpdatedAtColumn) {
      this.database.exec(
        'ALTER TABLE sessions ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0',
      )
    }
  }
}

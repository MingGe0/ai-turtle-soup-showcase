export type Difficulty = 'easy' | 'medium' | 'hard'

export type GameStatus = 'idle' | 'playing' | 'solved' | 'revealed'

export type ChatMessageType =
  | 'question'
  | 'guess'
  | 'inference'
  | 'hint_request'
  | 'answer'
  | 'hint'
  | 'guide'

export type GameAction = 'question' | 'guess' | 'inference' | 'hint_request'

export type ProgressState = 'advance' | 'stall'

export interface PublicCaseCard {
  caseId: string
  title: string
  difficulty: Difficulty
  isGuide?: boolean
  tags: string[]
  estimatedMinutes: number
  tone: string
  surface: string
}

export interface JudgmentRule {
  verdict: 'yes' | 'no' | 'irrelevant'
  patterns: string[]
  reply: string
  unlockHintLevel?: number
}

export interface CaseRuntimeCard extends PublicCaseCard {
  solution: string
  facts: string[]
  allowedAnswers: string[]
  hintLevels: string[]
  hintConcepts?: string[][]
  solveConcepts?: string[][]
  judgmentRules?: JudgmentRule[]
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  type: ChatMessageType
  timestamp: number
}

export interface GameSessionSnapshot {
  sessionId: string
  caseId: string
  title: string
  difficulty: Difficulty
  surface: string
  totalHintLevels: number
  hintLevel: number
  unlockedHints: string[]
  messages: ChatMessage[]
  gameStatus: GameStatus
  solution?: string
}

export interface GameSessionRecord extends GameSessionSnapshot {
  caseData: CaseRuntimeCard
  stallCount: number
  createdAt: number
  updatedAt: number
}

export interface GameMessageResult {
  reply: string
  replyType: ChatMessageType
  hintLevel: number
  gameStatus: GameStatus
  progress: ProgressState
  unlockedHints: string[]
  messages: ChatMessage[]
}

export interface RevealResult {
  solution: string
  gameStatus: 'revealed'
}

export interface ResultReview {
  summary: string
  keyPoints: string[]
  nextSuggestion: string
}

export interface GameService {
  listCases(): Promise<PublicCaseCard[]>
  getCaseById(caseId: string): Promise<PublicCaseCard | null>
  startGame(caseId: string): Promise<GameSessionSnapshot>
  getSession(sessionId: string): Promise<GameSessionSnapshot>
  sendMessage(
    sessionId: string,
    message: string,
    type: GameAction,
  ): Promise<GameMessageResult>
  revealGame(sessionId: string): Promise<RevealResult>
  reviewGame(sessionId: string): Promise<ResultReview>
}

export type Difficulty = 'easy' | 'medium' | 'hard'

export type GameStatus = 'idle' | 'playing' | 'solved' | 'revealed'

export type InputMode = 'question' | 'guess' | 'inference'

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

export type CaseCard = PublicCaseCard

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

export interface GameState {
  currentCase: CaseCard | null
  sessionId: string | null
  chatMessages: ChatMessage[]
  hintLevel: number
  stallCount: number
  gameStatus: GameStatus
  inputMode: InputMode
  totalHintLevels?: number
  unlockedHints?: string[]
  solution?: string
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

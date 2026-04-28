// ─────────────────────────────────────────────────────────────────
// Domain Types — Korean Customs AI Assistant
// ─────────────────────────────────────────────────────────────────

export type MessageRole = 'user' | 'assistant'

export type IntentType =
  | 'HS_CODE_CLASSIFICATION'
  | 'TARIFF_RATE_INQUIRY'
  | 'FTA_ELIGIBILITY'
  | 'IMPORT_PROCEDURE'
  | 'GENERAL_INQUIRY'

export type AgentName =
  | 'HSCodeAgent'
  | 'TariffRateAgent'
  | 'FTAAgent'
  | 'ImportProcedureAgent'
  | 'GeneralAgent'

export type ProcessingStepType =
  | 'intent_classification'
  | 'agent_selection'
  | 'rag_retrieval'
  | 'response_generation'

export type StepStatus = 'pending' | 'processing' | 'completed' | 'error'

export interface ProcessingStep {
  step: ProcessingStepType
  label: string
  status: StepStatus
  detail?: string
  durationMs?: number
}

export interface MessageMetadata {
  intent?: IntentType
  agent?: AgentName
  confidence?: number
  ragDocuments?: number
  processingSteps: ProcessingStep[]
  processingTimeMs?: number
}

export interface Message {
  id: string
  role: MessageRole
  content: string
  timestamp: Date
  isStreaming?: boolean
  metadata?: MessageMetadata
}

export interface Session {
  id: string
  title: string
  createdAt: Date
  messages: Message[]
}

// ─────────────────────────────────────────────────────────────────
// SSE Event Payloads
// ─────────────────────────────────────────────────────────────────

export interface IntentClassifiedEvent {
  intent: IntentType
  agent: AgentName
  confidence: number
}

export interface AgentSelectedEvent {
  agent: AgentName
  model: string
}

export interface RagRetrievedEvent {
  documents: number
  query: string
}

export interface TokenEvent {
  content: string
}

export interface DoneEvent {
  sessionId: string
  totalTokens: number
  processingTime: number
}

export interface ErrorEvent {
  message: string
}

export type SSEEventPayload =
  | IntentClassifiedEvent
  | AgentSelectedEvent
  | RagRetrievedEvent
  | TokenEvent
  | DoneEvent
  | ErrorEvent

// ─────────────────────────────────────────────────────────────────
// Display helpers
// ─────────────────────────────────────────────────────────────────

export const INTENT_LABELS: Record<IntentType, string> = {
  HS_CODE_CLASSIFICATION: 'HS 코드 분류',
  TARIFF_RATE_INQUIRY: '관세율 조회',
  FTA_ELIGIBILITY: 'FTA 적용',
  IMPORT_PROCEDURE: '수입 절차',
  GENERAL_INQUIRY: '일반 문의',
}

export const INTENT_COLORS: Record<IntentType, string> = {
  HS_CODE_CLASSIFICATION: '#6366f1',
  TARIFF_RATE_INQUIRY: '#f59e0b',
  FTA_ELIGIBILITY: '#22c55e',
  IMPORT_PROCEDURE: '#0ea5e9',
  GENERAL_INQUIRY: '#94a3b8',
}

export const STEP_LABELS: Record<ProcessingStepType, string> = {
  intent_classification: '의도 분류',
  agent_selection: '에이전트 선택',
  rag_retrieval: 'RAG 문서 검색',
  response_generation: '응답 생성',
}

export const DEFAULT_PROCESSING_STEPS: ProcessingStep[] = [
  { step: 'intent_classification', label: '의도 분류', status: 'pending' },
  { step: 'agent_selection', label: '에이전트 선택', status: 'pending' },
  { step: 'rag_retrieval', label: 'RAG 문서 검색', status: 'pending' },
  { step: 'response_generation', label: '응답 생성', status: 'pending' },
]

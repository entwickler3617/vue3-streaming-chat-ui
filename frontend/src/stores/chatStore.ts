import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Session, Message, ProcessingStep, MessageMetadata } from '@/types'
import { DEFAULT_PROCESSING_STEPS } from '@/types'

const STORAGE_KEY = 'customs-ai-sessions'
const MAX_SESSIONS = 20

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export const useChatStore = defineStore('chat', () => {
  const sessions = ref<Session[]>([])
  const activeSessionId = ref<string | null>(null)

  const activeSession = computed(() =>
    sessions.value.find((s) => s.id === activeSessionId.value) ?? null,
  )

  const activeMessages = computed(() => activeSession.value?.messages ?? [])

  // ── Session Management ───────────────────────────────────────────

  function createSession(): Session {
    const session: Session = {
      id: generateId(),
      title: '새 대화',
      createdAt: new Date(),
      messages: [],
    }
    sessions.value.unshift(session)
    // Keep max sessions
    if (sessions.value.length > MAX_SESSIONS) {
      sessions.value = sessions.value.slice(0, MAX_SESSIONS)
    }
    activeSessionId.value = session.id
    _persist()
    return session
  }

  function deleteSession(sessionId: string): void {
    const idx = sessions.value.findIndex((s) => s.id === sessionId)
    if (idx === -1) return
    sessions.value.splice(idx, 1)
    if (activeSessionId.value === sessionId) {
      activeSessionId.value = sessions.value[0]?.id ?? null
    }
    _persist()
  }

  function setActiveSession(sessionId: string): void {
    activeSessionId.value = sessionId
  }

  // ── Message Management ───────────────────────────────────────────

  /**
   * Add a message to a session. Returns the new message ID.
   * For user messages this is the "optimistic update" — rendered immediately.
   */
  function addMessage(
    sessionId: string,
    partial: Omit<Message, 'id'>,
  ): string {
    const session = sessions.value.find((s) => s.id === sessionId)
    if (!session) throw new Error(`Session not found: ${sessionId}`)

    const msg: Message = { id: generateId(), ...partial }
    session.messages.push(msg)

    // Auto-title session from first user message
    if (
      partial.role === 'user' &&
      session.messages.filter((m) => m.role === 'user').length === 1
    ) {
      session.title =
        partial.content.slice(0, 40) +
        (partial.content.length > 40 ? '…' : '')
    }

    _persist()
    return msg.id
  }

  /**
   * Create a placeholder assistant message with streaming=true and empty content.
   * Returns the new message ID.
   */
  function addStreamingPlaceholder(sessionId: string): string {
    const metadata: MessageMetadata = {
      processingSteps: DEFAULT_PROCESSING_STEPS.map((s) => ({ ...s })),
    }
    return addMessage(sessionId, {
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
      metadata,
    })
  }

  /**
   * Append a token to a streaming assistant message.
   */
  function appendToken(messageId: string, token: string): void {
    const msg = _findMessage(messageId)
    if (msg) msg.content += token
  }

  /**
   * Update a processing step on an assistant message.
   */
  function updateStep(messageId: string, patch: Partial<ProcessingStep> & { step: ProcessingStep['step'] }): void {
    const msg = _findMessage(messageId)
    if (!msg?.metadata) return
    const existing = msg.metadata.processingSteps.find((s) => s.step === patch.step)
    if (existing) Object.assign(existing, patch)
  }

  /**
   * Update intent/agent metadata on an assistant message.
   */
  function updateMetadata(messageId: string, patch: Partial<MessageMetadata>): void {
    const msg = _findMessage(messageId)
    if (!msg?.metadata) return
    Object.assign(msg.metadata, patch)
  }

  /**
   * Finalize a streaming message (stop the spinner, persist).
   */
  function finalizeMessage(messageId: string, processingTimeMs?: number): void {
    const msg = _findMessage(messageId)
    if (!msg) return
    msg.isStreaming = false
    if (msg.metadata && processingTimeMs !== undefined) {
      msg.metadata.processingTimeMs = processingTimeMs
    }
    _persist()
  }

  /**
   * Rollback (remove) a message — used when streaming fails.
   */
  function rollbackMessage(messageId: string): void {
    for (const session of sessions.value) {
      const idx = session.messages.findIndex((m) => m.id === messageId)
      if (idx !== -1) {
        session.messages.splice(idx, 1)
        _persist()
        return
      }
    }
  }

  // ── Persistence ──────────────────────────────────────────────────

  function loadSessions(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed: unknown[] = JSON.parse(raw)
      // Rehydrate Date objects (JSON.parse returns strings)
      sessions.value = (parsed as Array<Record<string, unknown>>).map((s) => ({
        ...(s as Omit<Session, 'createdAt' | 'messages'>),
        createdAt: new Date(s.createdAt as string),
        messages: ((s.messages as Array<Record<string, unknown>>) ?? []).map((m) => ({
          ...(m as Omit<Message, 'timestamp'>),
          timestamp: new Date(m.timestamp as string),
          isStreaming: false, // never restore mid-stream state
        })),
      }))
      if (sessions.value.length > 0) {
        activeSessionId.value = sessions.value[0].id
      }
    } catch {
      // Corrupted storage — start fresh
      localStorage.removeItem(STORAGE_KEY)
    }
  }

  // ── Private Helpers ──────────────────────────────────────────────

  function _findMessage(messageId: string): Message | undefined {
    for (const session of sessions.value) {
      const msg = session.messages.find((m) => m.id === messageId)
      if (msg) return msg
    }
    return undefined
  }

  function _persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.value))
    } catch {
      // Storage quota exceeded — silently ignore
    }
  }

  return {
    sessions,
    activeSessionId,
    activeSession,
    activeMessages,
    createSession,
    deleteSession,
    setActiveSession,
    addMessage,
    addStreamingPlaceholder,
    appendToken,
    updateStep,
    updateMetadata,
    finalizeMessage,
    rollbackMessage,
    loadSessions,
  }
})

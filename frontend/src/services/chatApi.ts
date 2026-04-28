/**
 * chatApi — API service layer
 * Abstracts the backend URL so swapping Mock → Spring Boot
 * requires only a one-line .env change.
 */

import { useSSEStream, type SSEStreamHandlers } from '@/composables/useSSEStream'
import { useRetry } from '@/composables/useRetry'

// Vite env variable (falls back to Vite proxy /api path)
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

export interface ChatStreamRequest {
  message: string
  sessionId: string
}

export interface SessionSummary {
  id: string
  title: string
  createdAt: string
  messageCount: number
  lastMessageAt: string
}

export function useChatApi() {
  const { stream, cancel, isStreaming } = useSSEStream()
  const { withRetry } = useRetry({
    maxAttempts: 3,
    initialDelayMs: 1_000,
    // Don't retry on 4xx (bad request / auth)
    shouldRetry: (err) => {
      if (err instanceof Error && /HTTP 4\d\d/.test(err.message)) return false
      return true
    },
  })

  function sendMessage(
    request: ChatStreamRequest,
    handlers: SSEStreamHandlers,
  ): Promise<void> {
    return withRetry(() =>
      stream(`${API_BASE}/api/chat/stream`, request as unknown as Record<string, unknown>, handlers),
    )
  }

  async function getSessions(): Promise<SessionSummary[]> {
    const res = await fetch(`${API_BASE}/api/sessions`)
    if (!res.ok) throw new Error(`Failed to load sessions: ${res.status}`)
    return res.json() as Promise<SessionSummary[]>
  }

  async function deleteSession(sessionId: string): Promise<void> {
    await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    })
  }

  return { sendMessage, getSessions, deleteSession, cancel, isStreaming }
}

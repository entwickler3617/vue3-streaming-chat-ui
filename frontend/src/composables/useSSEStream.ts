/**
 * useSSEStream — POST + SSE Streaming Composable
 *
 * Senior Differentiator #1:
 *   EventSource API supports GET only. To send POST body (sessionId, context, etc.)
 *   we use fetch + ReadableStream, which is the standard pattern for LLM streaming APIs.
 *
 * Handles:
 *   - Chunked SSE parsing with proper event-boundary buffering
 *   - AbortController for cancellation
 *   - Reactive isStreaming state
 */

import { ref } from 'vue'
import type {
  IntentClassifiedEvent,
  AgentSelectedEvent,
  RagRetrievedEvent,
  DoneEvent,
  ErrorEvent,
} from '@/types'

export interface SSEStreamHandlers {
  onIntentClassified?: (data: IntentClassifiedEvent) => void
  onAgentSelected?: (data: AgentSelectedEvent) => void
  onRagRetrieved?: (data: RagRetrievedEvent) => void
  onToken?: (content: string) => void
  onDone?: (data: DoneEvent) => void
  onError?: (data: ErrorEvent | Error) => void
}

export function useSSEStream() {
  const isStreaming = ref(false)
  let abortController: AbortController | null = null

  /**
   * Stream a POST request as SSE.
   * Properly buffers partial chunks so we never split an SSE event boundary.
   */
  async function stream(
    url: string,
    payload: Record<string, unknown>,
    handlers: SSEStreamHandlers,
  ): Promise<void> {
    // Cancel any in-flight request
    abortController?.abort()
    abortController = new AbortController()
    isStreaming.value = true

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify(payload),
        signal: abortController.signal,
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      if (!response.body) {
        throw new Error('Response body is null')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder('utf-8')
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        // Decode chunk and append to buffer
        buffer += decoder.decode(value, { stream: true })

        // SSE events are separated by double newlines (\n\n)
        // Split on double newlines to get complete event blocks
        const eventBlocks = buffer.split('\n\n')

        // The last element may be an incomplete block — keep it in the buffer
        buffer = eventBlocks.pop() ?? ''

        for (const block of eventBlocks) {
          if (!block.trim()) continue
          _dispatchBlock(block, handlers)
        }
      }

      // Process any remaining buffer content
      if (buffer.trim()) {
        _dispatchBlock(buffer, handlers)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Cancelled by caller — not an error
        return
      }
      handlers.onError?.(err instanceof Error ? err : new Error(String(err)))
    } finally {
      isStreaming.value = false
    }
  }

  function cancel(): void {
    abortController?.abort()
    abortController = null
  }

  return { stream, cancel, isStreaming }
}

// ── Private ────────────────────────────────────────────────────────

function _dispatchBlock(block: string, handlers: SSEStreamHandlers): void {
  let eventType = 'message'
  let eventData = ''

  for (const line of block.split('\n')) {
    if (line.startsWith('event: ')) {
      eventType = line.slice(7).trim()
    } else if (line.startsWith('data: ')) {
      eventData = line.slice(6)
    }
  }

  if (!eventData) return

  let data: Record<string, unknown>
  try {
    data = JSON.parse(eventData)
  } catch {
    return // Ignore malformed data
  }

  switch (eventType) {
    case 'intent_classified':
      handlers.onIntentClassified?.(data as unknown as IntentClassifiedEvent)
      break
    case 'agent_selected':
      handlers.onAgentSelected?.(data as unknown as AgentSelectedEvent)
      break
    case 'rag_retrieved':
      handlers.onRagRetrieved?.(data as unknown as RagRetrievedEvent)
      break
    case 'token':
      handlers.onToken?.((data as { content: string }).content)
      break
    case 'done':
      handlers.onDone?.(data as unknown as DoneEvent)
      break
    case 'error':
      handlers.onError?.(data as unknown as ErrorEvent)
      break
  }
}

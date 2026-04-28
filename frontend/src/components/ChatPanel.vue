<script setup lang="ts">
import { ref, nextTick, watch } from 'vue'
import { useChatStore } from '@/stores/chatStore'
import { useChatApi } from '@/services/chatApi'
import MessageBubble from '@/components/MessageBubble.vue'
import ChatInput from '@/components/ChatInput.vue'
import type { Session } from '@/types'

const props = defineProps<{ session: Session }>()

const store = useChatStore()
const { sendMessage, cancel, isStreaming } = useChatApi()

const messageListRef = ref<HTMLElement | null>(null)
const errorMessage = ref<string | null>(null)

// Auto-scroll to bottom when messages change
watch(
  () => props.session.messages.length,
  async () => {
    await nextTick()
    scrollToBottom()
  },
)

// Also scroll while streaming (content changes)
watch(
  () => {
    const msgs = props.session.messages
    const last = msgs[msgs.length - 1]
    return last?.content?.length ?? 0
  },
  () => scrollToBottom(),
)

function scrollToBottom(): void {
  if (messageListRef.value) {
    messageListRef.value.scrollTop = messageListRef.value.scrollHeight
  }
}

async function handleSend(text: string): Promise<void> {
  if (isStreaming.value) return
  errorMessage.value = null

  const sessionId = props.session.id

  // ── Optimistic UI — render user message immediately ─────────────
  const userMsgId = store.addMessage(sessionId, {
    role: 'user',
    content: text,
    timestamp: new Date(),
  })

  // ── Create streaming placeholder ─────────────────────────────────
  const assistantMsgId = store.addStreamingPlaceholder(sessionId)

  const startTime = Date.now()

  try {
    await sendMessage(
      { message: text, sessionId },
      {
        onIntentClassified: ({ intent, agent, confidence }) => {
          store.updateStep(assistantMsgId, {
            step: 'intent_classification',
            status: 'completed',
            detail: `${intent} (${Math.round(confidence * 100)}%)`,
          })
          store.updateStep(assistantMsgId, {
            step: 'agent_selection',
            status: 'completed',
            detail: agent,
          })
          store.updateMetadata(assistantMsgId, { intent, agent, confidence })
        },

        onAgentSelected: () => {
          store.updateStep(assistantMsgId, {
            step: 'rag_retrieval',
            status: 'processing',
          })
        },

        onRagRetrieved: ({ documents }) => {
          store.updateStep(assistantMsgId, {
            step: 'rag_retrieval',
            status: 'completed',
            detail: `${documents}개 문서 검색됨`,
          })
          store.updateStep(assistantMsgId, {
            step: 'response_generation',
            status: 'processing',
          })
        },

        onToken: (content) => {
          store.appendToken(assistantMsgId, content)
        },

        onDone: ({ processingTime }) => {
          store.updateStep(assistantMsgId, {
            step: 'response_generation',
            status: 'completed',
            detail: `${processingTime}ms`,
          })
          store.finalizeMessage(assistantMsgId, Date.now() - startTime)
        },

        onError: (err) => {
          const msg = err instanceof Error ? err.message : (err as { message: string }).message
          errorMessage.value = `오류가 발생했습니다: ${msg}`
          // Rollback both messages for clean state
          store.rollbackMessage(assistantMsgId)
          store.rollbackMessage(userMsgId)
        },
      },
    )
  } catch (err) {
    errorMessage.value = `연결 오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
    store.rollbackMessage(assistantMsgId)
    store.rollbackMessage(userMsgId)
  }
}

function handleCancel(): void {
  cancel()
  // Finalize the in-progress message
  const msgs = props.session.messages
  const lastMsg = msgs[msgs.length - 1]
  if (lastMsg?.isStreaming) {
    store.finalizeMessage(lastMsg.id)
  }
}
</script>

<template>
  <main class="chat-panel">
    <!-- Header -->
    <header class="chat-header">
      <div class="header-info">
        <h1 class="header-title">{{ session.title }}</h1>
        <span class="header-badge">{{ session.messages.length }}개 메시지</span>
      </div>
      <div class="header-tags">
        <span class="tag">Vue3</span>
        <span class="tag">SSE</span>
        <span class="tag tag-ai">Multi-Agent</span>
      </div>
    </header>

    <!-- Message List -->
    <div ref="messageListRef" class="message-list">
      <!-- Welcome message -->
      <div v-if="session.messages.length === 0" class="welcome">
        <div class="welcome-icon">🏛️</div>
        <h2>관세 AI 어시스턴트</h2>
        <p>관세율, HS 코드, FTA 적용 여부, 수입 통관 절차 등을 물어보세요.</p>
        <div class="example-queries">
          <button
            v-for="q in EXAMPLE_QUERIES"
            :key="q"
            class="example-btn"
            @click="handleSend(q)"
          >{{ q }}</button>
        </div>
      </div>

      <MessageBubble
        v-for="msg in session.messages"
        :key="msg.id"
        :message="msg"
      />
    </div>

    <!-- Error Toast -->
    <transition name="fade">
      <div v-if="errorMessage" class="error-toast" @click="errorMessage = null">
        <span>⚠️ {{ errorMessage }}</span>
        <span class="toast-close">✕</span>
      </div>
    </transition>

    <!-- Input Area -->
    <ChatInput
      :disabled="isStreaming"
      :is-streaming="isStreaming"
      @send="handleSend"
      @cancel="handleCancel"
    />
  </main>
</template>

<script lang="ts">
const EXAMPLE_QUERIES = [
  '노트북 컴퓨터의 HS 코드가 뭔가요?',
  '전기차 수입 관세율은 얼마인가요?',
  '한-미 FTA 원산지 증명 방법',
  '의약품 수입 통관 절차 알려주세요',
]
</script>

<style scoped>
.chat-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--bg-base);
}

/* ── Header ─────────────────────────────────────────────────────── */
.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.875rem 1.25rem;
  border-bottom: 1px solid var(--border);
  background: var(--bg-surface);
  flex-shrink: 0;
}

.header-info {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
}

.header-title {
  font-size: 0.9rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320px;
}

.header-badge {
  font-size: 0.7rem;
  background: rgba(99, 102, 241, 0.15);
  color: #a5b4fc;
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
}

.header-tags {
  display: flex;
  gap: 0.4rem;
  flex-shrink: 0;
}

.tag {
  font-size: 0.65rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--bg-pipeline);
  color: var(--text-muted);
  border: 1px solid var(--border);
}

.tag-ai {
  background: rgba(34, 197, 94, 0.1);
  color: var(--success);
  border-color: rgba(34, 197, 94, 0.3);
}

/* ── Message List ───────────────────────────────────────────────── */
.message-list {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* ── Welcome Screen ─────────────────────────────────────────────── */
.welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  text-align: center;
  padding: 2rem;
  animation: fadeIn 0.3s ease;
}

.welcome-icon { font-size: 2.5rem; margin-bottom: 0.75rem; }

.welcome h2 {
  font-size: 1.3rem;
  font-weight: 700;
  background: linear-gradient(135deg, #818cf8, #c084fc);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin-bottom: 0.5rem;
}

.welcome p {
  color: var(--text-secondary);
  font-size: 0.875rem;
  max-width: 400px;
  line-height: 1.6;
  margin-bottom: 1.5rem;
}

.example-queries {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
  max-width: 480px;
}

.example-btn {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  color: var(--text-secondary);
  border-radius: var(--radius);
  padding: 0.5rem 0.875rem;
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.15s;
  text-align: left;
}
.example-btn:hover {
  border-color: var(--accent);
  color: var(--text-primary);
  background: rgba(99, 102, 241, 0.08);
}

/* ── Error Toast ─────────────────────────────────────────────────── */
.error-toast {
  margin: 0 1rem 0.5rem;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  padding: 0.625rem 1rem;
  border-radius: var(--radius-sm);
  font-size: 0.8rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.toast-close { opacity: 0.6; font-size: 0.7rem; }

.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>

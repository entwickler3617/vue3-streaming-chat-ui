<script setup lang="ts">
import { ref, computed } from 'vue'

const props = defineProps<{
  disabled: boolean
  isStreaming: boolean
}>()

const emit = defineEmits<{
  send: [message: string]
  cancel: []
}>()

const inputText = ref('')
const textareaRef = ref<HTMLTextAreaElement | null>(null)

const canSend = computed(
  () => inputText.value.trim().length > 0 && !props.disabled,
)

function handleSend(): void {
  const text = inputText.value.trim()
  if (!text || props.disabled) return
  emit('send', text)
  inputText.value = ''
  // Reset textarea height
  if (textareaRef.value) {
    textareaRef.value.style.height = 'auto'
  }
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSend()
  }
}

function autoResize(): void {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`
}
</script>

<template>
  <footer class="chat-input-area">
    <div class="input-container" :class="{ focused: true }">
      <textarea
        ref="textareaRef"
        v-model="inputText"
        class="chat-textarea"
        placeholder="관세율, HS 코드, FTA 적용 여부 등을 물어보세요... (Shift+Enter: 줄바꿈)"
        :disabled="disabled"
        rows="1"
        @keydown="handleKeydown"
        @input="autoResize"
      />

      <div class="input-actions">
        <!-- Cancel streaming button -->
        <button
          v-if="isStreaming"
          class="btn-cancel"
          @click="emit('cancel')"
          title="생성 중지"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <rect x="4" y="4" width="16" height="16" rx="2" />
          </svg>
          중지
        </button>

        <!-- Send button -->
        <button
          v-else
          class="btn-send"
          :disabled="!canSend"
          @click="handleSend"
          title="전송 (Enter)"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z" />
          </svg>
        </button>
      </div>
    </div>

    <div class="input-footer">
      <span class="input-hint">Multi-Agent · SSE Streaming · PGVector RAG</span>
      <span class="char-count" :class="{ warn: inputText.length > 3500 }">
        {{ inputText.length }} / 4000
      </span>
    </div>
  </footer>
</template>

<style scoped>
.chat-input-area {
  padding: 0.75rem 1rem 0.875rem;
  border-top: 1px solid var(--border);
  background: var(--bg-surface);
  flex-shrink: 0;
}

.input-container {
  display: flex;
  align-items: flex-end;
  gap: 0.5rem;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 0.5rem 0.5rem 0.5rem 0.875rem;
  transition: border-color 0.15s;
}

.input-container:focus-within {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}

.chat-textarea {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  resize: none;
  color: var(--text-primary);
  font-size: 0.875rem;
  line-height: 1.6;
  font-family: inherit;
  min-height: 24px;
  max-height: 160px;
  overflow-y: auto;
}

.chat-textarea::placeholder { color: var(--text-muted); }
.chat-textarea:disabled { opacity: 0.5; cursor: not-allowed; }

/* ── Action Buttons ──────────────────────────────────────────────── */
.input-actions {
  display: flex;
  align-items: flex-end;
  gap: 0.375rem;
  flex-shrink: 0;
}

.btn-send {
  width: 34px;
  height: 34px;
  background: var(--accent);
  border: none;
  border-radius: var(--radius-sm);
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, transform 0.1s;
  flex-shrink: 0;
}
.btn-send:hover:not(:disabled) { background: var(--accent-hover); transform: scale(1.05); }
.btn-send:disabled { background: var(--bg-surface-hover); color: var(--text-muted); cursor: not-allowed; transform: none; }

.btn-cancel {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.35rem 0.75rem;
  height: 34px;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: var(--radius-sm);
  color: #fca5a5;
  cursor: pointer;
  font-size: 0.78rem;
  font-weight: 600;
  transition: background 0.15s;
}
.btn-cancel:hover { background: rgba(239, 68, 68, 0.2); }

/* ── Footer ──────────────────────────────────────────────────────── */
.input-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 0.375rem;
  padding: 0 0.125rem;
}

.input-hint {
  font-size: 0.68rem;
  color: var(--text-muted);
}

.char-count {
  font-size: 0.68rem;
  color: var(--text-muted);
}
.char-count.warn { color: var(--warning); }
</style>

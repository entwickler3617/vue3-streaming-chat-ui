<script setup lang="ts">
import { computed } from 'vue'
import type { Message } from '@/types'
import AgentPipeline from '@/components/AgentPipeline.vue'
import { INTENT_LABELS, INTENT_COLORS } from '@/types'

const props = defineProps<{ message: Message }>()

const isUser = computed(() => props.message.role === 'user')

/** Simple markdown → HTML (no external lib needed for this scope) */
function renderMarkdown(text: string): string {
  return (
    text
      // Headings
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      // Bold
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      // Inline code
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      // Code blocks
      .replace(/```[\w]*\n([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
      // Tables (header row detection)
      .replace(
        /(\|.+\|\n)(\|[-| :]+\|\n)((\|.+\|\n?)+)/g,
        (_, header, _sep, body) => {
          const th = header
            .trim()
            .slice(1, -1)
            .split('|')
            .map((c: string) => `<th>${c.trim()}</th>`)
            .join('')
          const rows = body
            .trim()
            .split('\n')
            .map((row: string) =>
              '<tr>' +
              row
                .trim()
                .slice(1, -1)
                .split('|')
                .map((c: string) => `<td>${c.trim()}</td>`)
                .join('') +
              '</tr>',
            )
            .join('')
          return `<table><thead><tr>${th}</tr></thead><tbody>${rows}</tbody></table>`
        },
      )
      // Blockquote
      .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
      // Unordered list
      .replace(/^\- (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
      // Ordered list
      .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
      // Line breaks → paragraphs for plain text lines
      .replace(/\n{2,}/g, '</p><p>')
      .replace(/^([^<].+)$/gm, (line) =>
        line.startsWith('<') ? line : `<p>${line}</p>`,
      )
  )
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
}

const intentLabel = computed(() =>
  props.message.metadata?.intent
    ? INTENT_LABELS[props.message.metadata.intent]
    : null,
)

const intentColor = computed(() =>
  props.message.metadata?.intent
    ? INTENT_COLORS[props.message.metadata.intent]
    : '#94a3b8',
)

const showPipeline = computed(
  () =>
    !isUser.value &&
    props.message.metadata?.processingSteps &&
    props.message.metadata.processingSteps.length > 0,
)
</script>

<template>
  <div class="message-wrapper" :class="isUser ? 'user' : 'assistant'">
    <!-- Assistant avatar -->
    <div v-if="!isUser" class="avatar">🤖</div>

    <div class="bubble-column">
      <!-- Intent badge -->
      <div v-if="intentLabel && !isUser" class="intent-badge" :style="{ '--intent-color': intentColor }">
        <span class="intent-dot"></span>
        {{ intentLabel }}
        <span v-if="message.metadata?.confidence" class="confidence">
          {{ Math.round((message.metadata.confidence ?? 0) * 100) }}%
        </span>
      </div>

      <!-- Agent Pipeline Visualization -->
      <AgentPipeline
        v-if="showPipeline"
        :steps="message.metadata!.processingSteps"
        :agent="message.metadata?.agent"
        :is-streaming="!!message.isStreaming"
      />

      <!-- Message Bubble -->
      <div class="bubble" :class="isUser ? 'bubble-user' : 'bubble-ai'">
        <!-- User message: plain text -->
        <template v-if="isUser">{{ message.content }}</template>

        <!-- AI message: rendered markdown -->
        <template v-else>
          <div
            class="md-content"
            v-html="renderMarkdown(message.content)"
          ></div>
          <!-- Streaming cursor -->
          <span v-if="message.isStreaming && message.content" class="cursor">▋</span>
          <!-- Typing dots when content is empty -->
          <div v-if="message.isStreaming && !message.content" class="typing-dots">
            <span></span><span></span><span></span>
          </div>
        </template>
      </div>

      <!-- Timestamp + processing time -->
      <div class="msg-footer">
        <span class="msg-time">{{ formatTime(message.timestamp) }}</span>
        <span
          v-if="!isUser && message.metadata?.processingTimeMs"
          class="proc-time"
        >
          ⚡ {{ message.metadata.processingTimeMs }}ms
        </span>
      </div>
    </div>

    <!-- User avatar -->
    <div v-if="isUser" class="avatar user-avatar">👤</div>
  </div>
</template>

<style scoped>
.message-wrapper {
  display: flex;
  gap: 0.625rem;
  max-width: 85%;
  animation: fadeIn 0.2s ease;
}

.message-wrapper.user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.message-wrapper.assistant {
  align-self: flex-start;
}

/* ── Avatars ─────────────────────────────────────────────────────── */
.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--bg-surface);
  border: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  flex-shrink: 0;
  margin-top: 2px;
}

.user-avatar {
  background: rgba(99, 102, 241, 0.15);
  border-color: rgba(99, 102, 241, 0.3);
}

/* ── Bubble Column ───────────────────────────────────────────────── */
.bubble-column {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}

/* ── Intent Badge ────────────────────────────────────────────────── */
.intent-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--intent-color) 40%, transparent);
  background: color-mix(in srgb, var(--intent-color) 12%, transparent);
  color: var(--intent-color);
  align-self: flex-start;
}

.intent-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--intent-color);
}

.confidence {
  opacity: 0.7;
  font-weight: 400;
}

/* ── Bubbles ─────────────────────────────────────────────────────── */
.bubble {
  padding: 0.75rem 1rem;
  border-radius: var(--radius);
  line-height: 1.65;
  font-size: 0.875rem;
  word-break: break-word;
}

.bubble-user {
  background: var(--bg-user-msg);
  color: #e0e7ff;
  border-bottom-right-radius: 4px;
}

.bubble-ai {
  background: var(--bg-ai-msg);
  color: var(--text-primary);
  border: 1px solid var(--border);
  border-bottom-left-radius: 4px;
}

/* ── Streaming cursor ────────────────────────────────────────────── */
.cursor {
  color: var(--accent);
  animation: blink 1s step-end infinite;
  margin-left: 1px;
}

/* ── Typing dots ─────────────────────────────────────────────────── */
.typing-dots {
  display: flex;
  gap: 4px;
  align-items: center;
  padding: 4px 0;
}
.typing-dots span {
  width: 6px;
  height: 6px;
  background: var(--text-muted);
  border-radius: 50%;
  animation: pulse 1.2s ease-in-out infinite;
}
.typing-dots span:nth-child(2) { animation-delay: 0.2s; }
.typing-dots span:nth-child(3) { animation-delay: 0.4s; }

/* ── Footer ──────────────────────────────────────────────────────── */
.msg-footer {
  display: flex;
  gap: 0.625rem;
  align-items: center;
}

.msg-time {
  font-size: 0.68rem;
  color: var(--text-muted);
}

.proc-time {
  font-size: 0.68rem;
  color: var(--success);
  opacity: 0.8;
}
</style>

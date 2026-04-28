<script setup lang="ts">
import { computed } from 'vue'
import { useChatStore } from '@/stores/chatStore'

const store = useChatStore()

const sortedSessions = computed(() =>
  [...store.sessions].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  ),
)

function formatDate(date: Date): string {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  if (diff < 60_000) return '방금 전'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}분 전`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}시간 전`
  return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })
}
</script>

<template>
  <aside class="sidebar">
    <!-- Header -->
    <div class="sidebar-header">
      <div class="logo">
        <span class="logo-icon">🏛️</span>
        <div class="logo-text">
          <span class="logo-title">관세 AI</span>
          <span class="logo-sub">Assistant</span>
        </div>
      </div>
      <button class="btn-new" @click="store.createSession()" title="새 대화">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>

    <!-- Session List -->
    <nav class="session-list">
      <div
        v-for="session in sortedSessions"
        :key="session.id"
        class="session-item"
        :class="{ active: session.id === store.activeSessionId }"
        @click="store.setActiveSession(session.id)"
      >
        <div class="session-icon">💬</div>
        <div class="session-info">
          <div class="session-title">{{ session.title }}</div>
          <div class="session-meta">
            <span>{{ formatDate(session.createdAt) }}</span>
            <span v-if="session.messages.length > 0" class="msg-count">
              {{ session.messages.length }}개
            </span>
          </div>
        </div>
        <button
          class="btn-delete"
          @click.stop="store.deleteSession(session.id)"
          title="삭제"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div v-if="sortedSessions.length === 0" class="empty-sessions">
        <p>대화 내역이 없습니다.</p>
      </div>
    </nav>

    <!-- Footer -->
    <div class="sidebar-footer">
      <div class="footer-badge">
        <span class="badge-dot"></span>
        <span>Mock Server 연결됨</span>
      </div>
      <div class="footer-hint">Spring Boot로 교체 가능</div>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  width: 260px;
  min-width: 260px;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ── Header ─────────────────────────────────────────────────────── */
.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 0.875rem;
  border-bottom: 1px solid var(--border);
}

.logo {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.logo-icon { font-size: 1.375rem; }

.logo-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.logo-title {
  font-size: 0.9rem;
  font-weight: 700;
  background: linear-gradient(135deg, #818cf8, #c084fc);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.logo-sub {
  font-size: 0.7rem;
  color: var(--text-muted);
  letter-spacing: 0.05em;
}

.btn-new {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  flex-shrink: 0;
}
.btn-new:hover {
  background: var(--accent);
  border-color: var(--accent);
  color: white;
}

/* ── Session List ───────────────────────────────────────────────── */
.session-list {
  flex: 1;
  overflow-y: auto;
  padding: 0.5rem;
}

.session-item {
  display: flex;
  align-items: flex-start;
  gap: 0.625rem;
  padding: 0.625rem 0.75rem;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background 0.12s;
  position: relative;
  group: true;
}
.session-item:hover { background: var(--bg-surface-hover); }
.session-item.active {
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(99, 102, 241, 0.3);
}

.session-icon {
  font-size: 0.875rem;
  margin-top: 2px;
  flex-shrink: 0;
}

.session-info {
  flex: 1;
  min-width: 0;
}

.session-title {
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-meta {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  margin-top: 2px;
  font-size: 0.7rem;
  color: var(--text-muted);
}

.msg-count {
  background: rgba(99, 102, 241, 0.2);
  color: #a5b4fc;
  padding: 0 5px;
  border-radius: 10px;
}

.btn-delete {
  opacity: 0;
  width: 20px;
  height: 20px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.12s;
  flex-shrink: 0;
}
.session-item:hover .btn-delete { opacity: 1; }
.btn-delete:hover { background: rgba(239, 68, 68, 0.2); color: var(--error); }

.empty-sessions {
  padding: 2rem 1rem;
  text-align: center;
  color: var(--text-muted);
  font-size: 0.8rem;
}

/* ── Footer ─────────────────────────────────────────────────────── */
.sidebar-footer {
  padding: 0.75rem;
  border-top: 1px solid var(--border);
}

.footer-badge {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.72rem;
  color: var(--success);
  font-weight: 500;
}

.badge-dot {
  width: 6px;
  height: 6px;
  background: var(--success);
  border-radius: 50%;
  animation: pulse 2s infinite;
}

.footer-hint {
  font-size: 0.68rem;
  color: var(--text-muted);
  margin-top: 2px;
}
</style>

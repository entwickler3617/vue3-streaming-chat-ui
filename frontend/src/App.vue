<script setup lang="ts">
import { onMounted } from 'vue'
import { useChatStore } from '@/stores/chatStore'
import SessionSidebar from '@/components/SessionSidebar.vue'
import ChatPanel from '@/components/ChatPanel.vue'

const store = useChatStore()

onMounted(() => {
  // Auto-create first session if none exist
  if (store.sessions.length === 0) {
    store.createSession()
  }
})
</script>

<template>
  <div class="app-layout">
    <SessionSidebar />
    <ChatPanel v-if="store.activeSession" :key="store.activeSessionId ?? ''" :session="store.activeSession" />
    <div v-else class="empty-state">
      <div class="empty-content">
        <div class="empty-icon">🏛️</div>
        <h2>관세 AI 어시스턴트</h2>
        <p>좌측에서 새 대화를 시작하거나 기존 대화를 선택하세요.</p>
        <button class="btn-primary" @click="store.createSession()">새 대화 시작</button>
      </div>
    </div>
  </div>
</template>

<style>
/* ── CSS Variables — Dark Theme ─────────────────────────────────── */
:root {
  --bg-base: #0f172a;
  --bg-sidebar: #1a2744;
  --bg-surface: #1e293b;
  --bg-surface-hover: #253450;
  --bg-input: #0f172a;
  --bg-user-msg: #3730a3;
  --bg-ai-msg: #1e293b;
  --bg-pipeline: #0f1c35;

  --accent: #6366f1;
  --accent-hover: #4f46e5;
  --success: #22c55e;
  --warning: #f59e0b;
  --error: #ef4444;
  --info: #0ea5e9;

  --text-primary: #e2e8f0;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;
  --text-inverse: #0f172a;

  --border: #334155;
  --border-focus: #6366f1;
  --radius: 12px;
  --radius-sm: 6px;
  --shadow: 0 4px 24px rgba(0, 0, 0, 0.4);
}

/* ── Reset & Base ───────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: 'Pretendard', 'Noto Sans KR', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  background: var(--bg-base);
  color: var(--text-primary);
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}

/* ── Scrollbar ──────────────────────────────────────────────────── */
::-webkit-scrollbar { width: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }

/* ── Markdown styles for AI messages ───────────────────────────── */
.md-content h2 {
  font-size: 1rem;
  font-weight: 700;
  color: var(--accent);
  margin: 1rem 0 0.5rem;
  padding-bottom: 0.25rem;
  border-bottom: 1px solid var(--border);
}
.md-content h3 {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0.75rem 0 0.35rem;
}
.md-content p { margin: 0.4rem 0; }
.md-content ul, .md-content ol { padding-left: 1.4rem; margin: 0.4rem 0; }
.md-content li { margin: 0.2rem 0; }
.md-content strong { color: #c7d2fe; }
.md-content code {
  background: rgba(99, 102, 241, 0.15);
  color: #a5b4fc;
  padding: 1px 6px;
  border-radius: 4px;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  font-size: 0.85em;
}
.md-content pre {
  background: #0a1628;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0.75rem 1rem;
  overflow-x: auto;
  margin: 0.5rem 0;
}
.md-content pre code {
  background: none;
  color: #e2e8f0;
  padding: 0;
}
.md-content table {
  width: 100%;
  border-collapse: collapse;
  margin: 0.5rem 0;
  font-size: 0.85rem;
}
.md-content th {
  background: rgba(99, 102, 241, 0.2);
  padding: 0.4rem 0.75rem;
  text-align: left;
  font-weight: 600;
  border: 1px solid var(--border);
}
.md-content td {
  padding: 0.35rem 0.75rem;
  border: 1px solid var(--border);
}
.md-content tr:nth-child(even) td { background: rgba(255,255,255,0.03); }
.md-content blockquote {
  border-left: 3px solid var(--accent);
  padding: 0.4rem 0.75rem;
  background: rgba(99, 102, 241, 0.08);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  margin: 0.5rem 0;
  color: var(--text-secondary);
  font-size: 0.88rem;
}

/* ── Shared Button ──────────────────────────────────────────────── */
.btn-primary {
  background: var(--accent);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  padding: 0.5rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s;
}
.btn-primary:hover { background: var(--accent-hover); }
.btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

/* ── Animations ─────────────────────────────────────────────────── */
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
@keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
@keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
</style>

<style scoped>
.app-layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-content {
  text-align: center;
  max-width: 340px;
}

.empty-icon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.empty-content h2 {
  font-size: 1.4rem;
  font-weight: 700;
  margin-bottom: 0.5rem;
  background: linear-gradient(135deg, #6366f1, #a78bfa);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.empty-content p {
  color: var(--text-secondary);
  margin-bottom: 1.5rem;
  font-size: 0.9rem;
}
</style>

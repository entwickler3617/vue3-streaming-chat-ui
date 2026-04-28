<script setup lang="ts">
import { computed } from 'vue'
import type { ProcessingStep, AgentName } from '@/types'

const props = defineProps<{
  steps: ProcessingStep[]
  agent?: AgentName
  isStreaming: boolean
}>()

function statusIcon(status: ProcessingStep['status']): string {
  switch (status) {
    case 'completed': return '✓'
    case 'processing': return '⟳'
    case 'error': return '✗'
    default: return '○'
  }
}

function statusClass(status: ProcessingStep['status']): string {
  switch (status) {
    case 'completed': return 'step-completed'
    case 'processing': return 'step-processing'
    case 'error': return 'step-error'
    default: return 'step-pending'
  }
}

const allCompleted = computed(() =>
  props.steps.every((s) => s.status === 'completed'),
)

const activeCount = computed(() =>
  props.steps.filter((s) => s.status !== 'pending').length,
)
</script>

<template>
  <div class="pipeline" :class="{ collapsed: allCompleted && !isStreaming }">
    <div class="pipeline-header">
      <span class="pipeline-label">
        <span class="pipeline-icon">⚡</span>
        Processing Pipeline
      </span>
      <span v-if="agent" class="agent-badge">{{ agent }}</span>
    </div>

    <div class="steps">
      <div
        v-for="(step, idx) in steps"
        :key="step.step"
        class="step"
        :class="[statusClass(step.status), { 'is-last': idx === steps.length - 1 }]"
      >
        <!-- Connector line -->
        <div class="step-connector">
          <div class="step-icon-wrap">
            <span
              class="step-icon"
              :class="{ spinning: step.status === 'processing' }"
            >{{ statusIcon(step.status) }}</span>
          </div>
          <div v-if="idx < steps.length - 1" class="step-line"></div>
        </div>

        <!-- Step Content -->
        <div class="step-content">
          <span class="step-label">{{ step.label }}</span>
          <span v-if="step.detail" class="step-detail">{{ step.detail }}</span>
          <span v-else-if="step.status === 'processing'" class="step-detail processing-text">
            처리 중...
          </span>
        </div>
      </div>
    </div>

    <!-- Progress bar -->
    <div class="progress-bar">
      <div
        class="progress-fill"
        :style="{ width: `${(activeCount / steps.length) * 100}%` }"
      ></div>
    </div>
  </div>
</template>

<style scoped>
.pipeline {
  background: var(--bg-pipeline);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 0.625rem 0.875rem 0.5rem;
  font-size: 0.775rem;
  transition: all 0.3s ease;
}

/* Collapsed state when all done */
.pipeline.collapsed {
  background: rgba(34, 197, 94, 0.05);
  border-color: rgba(34, 197, 94, 0.2);
}

/* ── Header ─────────────────────────────────────────────────────── */
.pipeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.625rem;
}

.pipeline-label {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-weight: 600;
  color: var(--text-secondary);
  font-size: 0.7rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.pipeline-icon { font-size: 0.75rem; }

.agent-badge {
  font-size: 0.68rem;
  background: rgba(99, 102, 241, 0.15);
  color: #a5b4fc;
  padding: 1px 7px;
  border-radius: 8px;
  border: 1px solid rgba(99, 102, 241, 0.25);
  font-weight: 600;
}

/* ── Steps ───────────────────────────────────────────────────────── */
.steps {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.step {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
}

/* ── Step Connector (icon + line) ────────────────────────────────── */
.step-connector {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
  width: 18px;
}

.step-icon-wrap {
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 0.7rem;
  font-weight: 700;
}

.step-line {
  width: 1px;
  height: 8px;
  background: var(--border);
  margin: 1px 0;
}

/* ── Icon state colors ───────────────────────────────────────────── */
.step-completed .step-icon-wrap {
  background: rgba(34, 197, 94, 0.15);
  color: var(--success);
}
.step-completed .step-line { background: var(--success); opacity: 0.4; }

.step-processing .step-icon-wrap {
  background: rgba(245, 158, 11, 0.15);
  color: var(--warning);
}

.step-pending .step-icon-wrap {
  background: rgba(100, 116, 139, 0.1);
  color: var(--text-muted);
}

.step-error .step-icon-wrap {
  background: rgba(239, 68, 68, 0.15);
  color: var(--error);
}

.spinning {
  animation: spin 0.8s linear infinite;
  display: inline-block;
}

/* ── Step Content ────────────────────────────────────────────────── */
.step-content {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1px 0;
  min-height: 18px;
  flex: 1;
}

.step-label {
  color: var(--text-secondary);
  font-weight: 500;
  white-space: nowrap;
}

.step-completed .step-label { color: var(--text-primary); }
.step-processing .step-label { color: var(--warning); }

.step-detail {
  font-size: 0.7rem;
  color: var(--text-muted);
  background: rgba(255,255,255,0.04);
  padding: 0 5px;
  border-radius: 4px;
  white-space: nowrap;
}

.step-completed .step-detail {
  color: var(--success);
  background: rgba(34, 197, 94, 0.08);
}

.processing-text {
  animation: pulse 1.2s ease-in-out infinite;
  color: var(--warning) !important;
}

/* ── Progress Bar ────────────────────────────────────────────────── */
.progress-bar {
  height: 2px;
  background: var(--border);
  border-radius: 1px;
  margin-top: 0.5rem;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #6366f1, #22c55e);
  border-radius: 1px;
  transition: width 0.4s ease;
}
</style>

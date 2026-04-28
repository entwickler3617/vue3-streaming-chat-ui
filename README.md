# 🏛️ 관세 AI 어시스턴트 — Vue3 Streaming Chat UI

> **Vue3 + Spring Boot SSE** 기반 Multi-Agent 관세 질의응답 시스템  
> LangChain/LangGraph Intent 라우팅 · PGVector RAG · 스트리밍 파이프라인 실시간 시각화

[![Vue3](https://img.shields.io/badge/Vue-3.4-42b883?logo=vue.js)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.x-6DB33F?logo=spring)](https://spring.io/projects/spring-boot)
[![Spring AI](https://img.shields.io/badge/Spring%20AI-1.x-6DB33F?logo=spring)](https://spring.io/projects/spring-ai)
[![LangChain](https://img.shields.io/badge/LangChain-0.2-1C3C3C?logo=langchain)](https://www.langchain.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## 🎬 데모

> **로컬 실행 후 스크린샷/GIF를 이 위치에 삽입하세요**  
> `docs/demo.gif` — `npm run demo:record` 로 자동 녹화 가능 (추가 설정 필요)

```
┌─ 관세 AI 어시스턴트 ─────────────────────────────────────────────┐
│  Sessions      │  💬 전기차 수입 관세율이 궁금합니다              │
│ ─────────────  │  ─────────────────────────────────────────────  │
│ ▶ 전기차 관세  │  👤 전기차 수입 관세율이 궁금합니다             │
│   HS코드 조회  │                                                  │
│   FTA 혜택    │  🤖 ┌─ Processing Pipeline ──────────────────┐  │
│               │     │ ✓ 의도 분류   TARIFF_RATE_INQUIRY (91%) │  │
│  + 새 대화    │     │ ✓ 에이전트    TariffRateAgent           │  │
│               │     │ ✓ RAG 검색   3개 문서 검색됨            │  │
│               │     │ ⟳ 응답 생성  스트리밍 중...             │  │
│               │     └─────────────────────────────────────────┘  │
│               │     수입 관세율 조회 결과를 안내드리겠습니다...   │
│               │                                                  │
│               │  [메시지를 입력하세요...]           [전송 ▶]    │
└───────────────┴──────────────────────────────────────────────────┘
```

---

## 🏗️ 시스템 아키텍처

```mermaid
flowchart TD
    User([👤 사용자]) -->|"채팅 메시지 입력"| UI

    subgraph FE ["🖥️ Frontend — Vue3 + TypeScript + Pinia"]
        UI["ChatPanel.vue\n메시지 전송/수신"] --> SSEClient["useSSEStream.ts\nfetch ReadableStream\nPOST + SSE 스트리밍"]
        SSEClient --> Store["Pinia chatStore\n세션·메시지 상태 관리\nlocalStorage 하이드레이션"]
        Store --> AgentPipeline["AgentPipeline.vue\n파이프라인 실시간 시각화"]
        Store --> MessageBubble["MessageBubble.vue\nMarkdown 렌더링"]
        Retry["useRetry.ts\n지수 백오프 + Jitter"] -.->|재연결 제어| SSEClient
    end

    subgraph MOCK ["🔧 Mock Server — Node.js Express (현재)"]
        MockAPI["POST /api/chat/stream\nSSE endpoint"] --> IntentCls["Intent Classifier\n키워드 기반 분류"]
        IntentCls -->|TARIFF_RATE_INQUIRY| TA["TariffRateAgent"]
        IntentCls -->|HS_CODE_CLASSIFICATION| HA["HSCodeAgent"]
        IntentCls -->|FTA_ELIGIBILITY| FA["FTAAgent"]
        IntentCls -->|IMPORT_PROCEDURE| PA["ImportProcedureAgent"]
        TA & HA & FA & PA -->|"SSE: intent_classified\nrag_retrieved\ntoken\ndone"| MockAPI
    end

    subgraph PROD ["🚀 Production — Spring Boot + LangChain (전환 대상)"]
        SB["Spring Boot 3\nAPI Gateway\nSession 관리"] --> LG["LangGraph\nMulti-Agent Supervisor"]
        LG --> SA["Spring AI\nChatClient + Advisors"]
        SA --> PGV[("PGVector\n관세율 DB\nHS코드 색인")]
        SA --> LLM["OpenAI GPT-4o\n/ Anthropic Claude"]
        SB -->|"동일한 SSE API 계약"| SB
    end

    UI -->|"POST /api/chat/stream"| MockAPI
    UI -.->|"API_BASE_URL 변경만으로\n프로덕션 전환"| SB

    classDef fe fill:#1e3a5f,stroke:#6366f1,color:#e2e8f0,rx:8
    classDef mock fill:#3b2f0f,stroke:#f59e0b,color:#e2e8f0,rx:8
    classDef prod fill:#0f2e1a,stroke:#22c55e,color:#e2e8f0,rx:8
    class UI,SSEClient,Store,AgentPipeline,MessageBubble,Retry fe
    class MockAPI,IntentCls,TA,HA,FA,PA mock
    class SB,LG,SA,PGV,LLM prod
```

### SSE 이벤트 시퀀스

```mermaid
sequenceDiagram
    participant U as 👤 사용자
    participant V as Vue3 UI
    participant S as Mock/Spring Boot Server
    participant R as RAG (PGVector)

    U->>V: 메시지 입력 & 전송
    V->>V: Optimistic UI 업데이트 (즉시 렌더링)
    V->>+S: POST /api/chat/stream (fetch + ReadableStream)

    S-->>V: event: intent_classified { intent, agent, confidence }
    V->>V: AgentPipeline Step 1 ✓ 업데이트

    S->>R: RAG 유사도 검색 (top-k=5)
    R-->>S: 관련 문서 반환
    S-->>V: event: rag_retrieved { documents: 3 }
    V->>V: AgentPipeline Step 3 ✓ 업데이트

    loop 토큰 스트리밍
        S-->>V: event: token { content: "word " }
        V->>V: 실시간 텍스트 렌더링
    end

    S-->>-V: event: done { sessionId, totalTokens, processingTime }
    V->>V: isStreaming = false, localStorage 저장
```

---

## ⭐ Senior Engineer 차별화 5가지

### 1. POST + SSE 스트리밍 — `fetch ReadableStream` 패턴
> `EventSource` API는 **GET 요청만 지원**하여 요청 본문(sessionId, context)을 전달할 수 없음.  
> `fetch API + ReadableStream`으로 POST body + SSE 스트리밍을 결합해 LLM API 표준 패턴 구현.

```typescript
// ❌ 일반적인 실수 — EventSource는 POST 불가
// const es = new EventSource('/api/chat/stream') // GET only!

// ✅ 시니어 패턴 — fetch ReadableStream으로 POST + SSE
const response = await fetch('/api/chat/stream', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ message, sessionId }),
  signal: abortController.signal,
})
const reader = response.body!.getReader()
// SSE 청크 파싱 (이벤트 경계 고려)...
```

### 2. 지수 백오프 재연결 + Jitter — Thundering Herd 방지
> 네트워크 단절 시 1초 → 2초 → 4초 → 8초... 최대 30초로 재연결.  
> ±20% Jitter 적용으로 다수 클라이언트 동시 재연결(thundering herd) 방지.

```typescript
const delay = Math.min(initialDelay * 2 ** (attempt - 1), maxDelay)
const jittered = delay * (0.8 + Math.random() * 0.4) // ±20% jitter
```

### 3. Optimistic UI + 자동 롤백
> 서버 응답 전에 사용자 메시지를 **즉시 렌더링** → UX 향상.  
> 스트리밍 오류 발생 시 메시지 롤백 + 토스트 알림으로 일관된 UI 상태 보장.

### 4. Multi-Agent 파이프라인 실시간 시각화
> Intent 분류 → Agent 선택 → RAG 검색 → 응답 생성 각 단계를  
> SSE 이벤트 수신 시 실시간으로 `AgentPipeline.vue`에 반영.  
> 사용자가 "AI가 무엇을 하고 있는지" 투명하게 볼 수 있어 신뢰도 향상.

### 5. 세션 하이드레이션 패턴 — localStorage + 서버 복원
> 페이지 새로고침 후에도 대화 히스토리 유지.  
> `Date` 타입 직렬화/역직렬화 처리 + 서버 세션 API 폴백으로 이중 안전망 구현.

```typescript
// Date 직렬화 문제 처리 — JSON.parse는 Date 문자열을 string으로 복원
sessions.value = parsed.map((s: any) => ({
  ...s,
  createdAt: new Date(s.createdAt),           // string → Date 복원
  messages: s.messages.map((m: any) => ({
    ...m,
    timestamp: new Date(m.timestamp),
  })),
}))
```

---

## 🛠️ 기술 스택

| 레이어 | 기술 | 역할 |
|--------|------|------|
| **Frontend** | Vue3 + TypeScript + Vite | SPA, Composition API |
| **상태 관리** | Pinia | 세션/메시지 전역 상태 |
| **스트리밍** | fetch ReadableStream | POST + SSE 수신 |
| **Mock Backend** | Node.js + Express | SSE 스트리밍 서버 |
| **Production** | Spring Boot 3 + Spring AI | API Gateway, ChatClient |
| **AI Orchestration** | LangChain / LangGraph | Multi-Agent Supervisor |
| **Vector DB** | PGVector (PostgreSQL) | 관세 문서 RAG |
| **LLM** | OpenAI GPT-4o | 응답 생성 |
| **배포** | Docker Compose | 컨테이너 오케스트레이션 |

---

## 📁 프로젝트 구조

```
vue3-streaming-chat-ui/
├── 📄 README.md                      ← 아키텍처 + 차별화 포인트
├── 🐳 docker-compose.yml             ← 원커맨드 실행
├── frontend/                         ← Vue3 + TypeScript
│   ├── src/
│   │   ├── types/index.ts            ← 도메인 타입 정의
│   │   ├── stores/chatStore.ts       ← Pinia 세션/메시지 관리
│   │   ├── composables/
│   │   │   ├── useSSEStream.ts       ★ POST+SSE ReadableStream
│   │   │   └── useRetry.ts           ★ 지수 백오프 + Jitter
│   │   ├── services/chatApi.ts       ← API 추상화 레이어
│   │   ├── App.vue                   ← 루트 레이아웃
│   │   └── components/
│   │       ├── SessionSidebar.vue    ← 세션 목록
│   │       ├── ChatPanel.vue         ← 메시지 + 스트리밍 처리
│   │       ├── MessageBubble.vue     ← 메시지 렌더링
│   │       ├── AgentPipeline.vue     ★ 파이프라인 시각화
│   │       └── ChatInput.vue         ← 입력창
│   └── package.json
└── mock-server/                      ← Node.js SSE Mock
    ├── server.js                     ← 관세 도메인 응답 템플릿
    └── package.json
```

---

## 🚀 빠른 시작

### 요구 사항
- Node.js 18+
- npm 9+

### 1. Mock 서버 실행

```powershell
# PowerShell
cd mock-server ; npm install ; npm start
# → http://localhost:3001
```

```bash
# bash / zsh
cd mock-server && npm install && npm start
```

### 2. Vue3 프론트엔드 실행

```powershell
# PowerShell
cd frontend ; npm install ; npm run dev
# → http://localhost:5173
```

```bash
# bash / zsh
cd frontend && npm install && npm run dev
```

### 3. Docker Compose (원커맨드)

```bash
docker compose up
# Mock Server: http://localhost:3001
# Frontend:    http://localhost:5173
```

---

## 📡 SSE API 명세

### `POST /api/chat/stream`

**Request Body**
```json
{
  "message": "전기차 수입 관세율이 궁금합니다",
  "sessionId": "uuid-v4"
}
```

**SSE Event Stream**

| Event | Payload | 시점 |
|-------|---------|------|
| `intent_classified` | `{ intent, agent, confidence }` | ~500ms |
| `agent_selected` | `{ agent, model }` | ~700ms |
| `rag_retrieved` | `{ documents, query }` | ~1.3s |
| `token` | `{ content: "word " }` | 스트리밍 중 |
| `done` | `{ sessionId, totalTokens, processingTime }` | 완료 |
| `error` | `{ message }` | 오류 시 |

**Intent 타입**

| Intent | 담당 Agent | 예시 질문 |
|--------|-----------|----------|
| `HS_CODE_CLASSIFICATION` | HSCodeAgent | "노트북 HS 코드가 뭔가요?" |
| `TARIFF_RATE_INQUIRY` | TariffRateAgent | "전기차 수입 관세율은?" |
| `FTA_ELIGIBILITY` | FTAAgent | "한-미 FTA 적용 방법" |
| `IMPORT_PROCEDURE` | ImportProcedureAgent | "의약품 수입 절차" |
| `GENERAL_INQUIRY` | GeneralAgent | "관세청 연락처" |

---

## 🔄 Mock → Spring Boot 프로덕션 전환

프론트엔드 `.env` 파일 한 줄만 변경하면 됩니다:

```bash
# .env.local
VITE_API_BASE_URL=http://your-spring-boot-api:8080
```

**Spring Boot 구현 체크리스트:**

```
☐ POST /api/chat/stream  (SseEmitter 또는 WebFlux Flux<ServerSentEvent>)
☐ GET  /api/sessions     (세션 목록)
☐ GET  /api/sessions/:id (세션 상세)
☐ DELETE /api/sessions/:id
☐ Spring AI ChatClient + StreamingChatModel
☐ LangGraph StateGraph (Intent Router → Specialist Agent)
☐ PGVector VectorStore + EmbeddingModel
☐ Spring Security (JWT 인증)
```

**Spring AI 스트리밍 패턴:**

```java
@PostMapping(value = "/api/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
public Flux<ServerSentEvent<String>> streamChat(@RequestBody ChatRequest request) {
    return chatOrchestrator.streamWithPipeline(request)
        .map(event -> ServerSentEvent.<String>builder()
            .event(event.type())
            .data(objectMapper.writeValueAsString(event.payload()))
            .build());
}
```

---

## 🗃️ 관세 도메인 예시 질문

프로젝트는 **대한민국 관세청 업무** 도메인으로 구성되었습니다:

```
HS 코드 분류
  → "노트북 컴퓨터의 HS 코드가 뭔가요?"
  → "가죽 지갑 품목분류 알려주세요"

관세율 조회
  → "전기차 수입 관세율은 얼마인가요?"
  → "와인 수입 시 세금 총 얼마나 내나요?"

FTA 적용
  → "한-미 FTA로 관세 혜택 받을 수 있나요?"
  → "원산지 증명서 어떻게 발급하나요?"

수입 통관 절차
  → "의약품 수입할 때 필요한 서류는?"
  → "개인통관 고유부호 어떻게 발급받나요?"
```

---

## 🔗 관련 포트폴리오 (동일 관세 도메인)

| 프로젝트 | 기술 | 설명 |
|---------|------|------|
| [tariff-langchain-agent](../tariff-langchain-agent) | Python + LangGraph | Multi-Agent 관세 분류 백엔드 |
| [customs-rag-pgvector](../customs-rag-pgvector) | Spring AI + PGVector | 관세법령 RAG 파이프라인 |
| **vue3-streaming-chat-ui** | Vue3 + SSE | ← 현재 프로젝트 |

---

## 📝 Design Decision Records (ADR)

### ADR-001: EventSource 대신 fetch ReadableStream 채택
- **배경**: LLM API는 POST + JSON body 필요 (sessionId, context 포함)
- **결정**: `fetch` + `ReadableStream.getReader()` 패턴 채택
- **결과**: POST body 지원 + Abort 제어 + HTTP 상태 코드 처리 가능

### ADR-002: Pinia 선택 (Vuex 미채택)
- **배경**: Vue3 공식 상태 관리, Composition API 친화적
- **결정**: Pinia의 `defineStore` + Composition API 스타일 채택
- **결과**: TypeScript 자동 추론, DevTools 통합, 보일러플레이트 최소화

### ADR-003: Mock-First 개발 전략
- **배경**: 백엔드 없이 프론트엔드 개발/데모 필요
- **결정**: 동일한 SSE API 계약을 준수하는 Node.js Mock 서버 구현
- **결과**: 백엔드 독립적 개발, 언제든 프로덕션으로 교체 가능

---

## 📜 License

MIT © 2025

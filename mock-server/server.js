'use strict';

const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3001;

// ─────────────────────────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────────────────────────
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:4173', 'http://localhost:3000'],
  credentials: true,
}));
app.use(express.json({ limit: '10kb' }));

// ─────────────────────────────────────────────────────────────────
// In-Memory Session Store (Production: Redis / DB)
// ─────────────────────────────────────────────────────────────────
const sessions = new Map();

// ─────────────────────────────────────────────────────────────────
// Intent Classification — keyword-based (Production: LLM + few-shot)
// ─────────────────────────────────────────────────────────────────
function classifyIntent(message) {
  const m = message.toLowerCase();

  if (/(hs\s*코드|품목\s*분류|tariff heading|hscode|hs code|품목번호)/i.test(m)) {
    return { intent: 'HS_CODE_CLASSIFICATION', agent: 'HSCodeAgent', confidence: 0.94 };
  }
  if (/(관세율|세율|관세|tariff rate|duty rate|수입세)/i.test(m)) {
    return { intent: 'TARIFF_RATE_INQUIRY', agent: 'TariffRateAgent', confidence: 0.91 };
  }
  if (/(fta|자유무역협정|원산지|협정세율|free trade|원산지증명)/i.test(m)) {
    return { intent: 'FTA_ELIGIBILITY', agent: 'FTAAgent', confidence: 0.89 };
  }
  if (/(수입\s*절차|통관|수입신고|import procedure|clearance|보세|검역)/i.test(m)) {
    return { intent: 'IMPORT_PROCEDURE', agent: 'ImportProcedureAgent', confidence: 0.87 };
  }
  return { intent: 'GENERAL_INQUIRY', agent: 'GeneralAgent', confidence: 0.75 };
}

// ─────────────────────────────────────────────────────────────────
// Mock Response Templates — Korean Customs Domain
// ─────────────────────────────────────────────────────────────────
const MOCK_RESPONSES = {
  HS_CODE_CLASSIFICATION: `HS 코드 분류 결과를 안내드리겠습니다.

## 분류 결과

| 항목 | 내용 |
|------|------|
| **HS 코드** | 8471.30.0000 |
| **품목명** | 휴대용 자동자료처리기계 (노트북) |
| **세율 (기본)** | 8% |
| **세율 (ITA 협정)** | 0% |
| **부가가치세** | 10% |

## 분류 근거

본 제품은 **제84류 — 원자로, 보일러, 기계류**에 해당하며, 세부적으로 **8471호 — 자동자료처리기계** → **8471.30 — 휴대용 (무게 10kg 이하)** 로 분류됩니다.

주요 분류 기준:
- 마이크로프로세서, 메모리, 입출력 장치가 동일 하우징에 통합
- 배터리 내장으로 외부 전원 없이 구동 가능
- 무게 10kg 이하 (관세율표 주 제5호)

## 적용 가능한 협정세율

| 협정 | 세율 | 원산지 기준 |
|------|------|------------|
| WTO/ITA 협정 | **0%** | 정보기술협정 대상 품목 |
| 한-미 FTA | 0% | 미국 원산지 |
| 한-EU FTA | 0% | EU 원산지 |

> ℹ️ 정확한 분류를 위해 **관세청 품목분류 사전심사** 신청을 권장드립니다. (관세법 제86조)`,

  TARIFF_RATE_INQUIRY: `수입 관세율 조회 결과를 안내드리겠습니다.

## 전기차 (HS: 8703.80) 관세율 현황

| 구분 | 세율 | 비고 |
|------|------|------|
| **기본세율** | 8% | 모든 국가 적용 |
| WTO 양허세율 | 8% | WTO 회원국 |
| **한-미 FTA** | **0%** | 미국 원산지 제품 |
| **한-EU FTA** | **0%** | EU 원산지 제품 |
| 한-중 FTA | 5% | 중국 원산지 (단계적 인하 중) |
| 한-아세안 FTA | 5% | 아세안 10개국 원산지 |

## 수입 시 부담 세금 합계

과세표준 = 수입신고가격(CIF) 기준:

1. **관세**: CIF × 세율 (예: 8%)
2. **개별소비세**: 차량가액 × 5%
3. **교육세**: 개별소비세 × 30%
4. **부가가치세**: (CIF + 관세 + 개소세 + 교육세) × 10%

> 예시: CIF USD 50,000 (약 6,700만원) 전기차 기본세율 적용 시  
> 관세 536만원 + 개소세 335만원 + 교육세 100만원 + 부가세 767만원 = **약 1,738만원**

## 납부 방법

관세청 **유니패스(UNI-PASS)** 시스템 → 인터넷 뱅킹 또는 신용카드 납부 가능`,

  FTA_ELIGIBILITY: `FTA 협정 적용 검토 결과를 안내드리겠습니다.

## 적용 가능한 FTA 협정

| FTA 협정 | 협정세율 | 원산지 기준 | 증명 방식 |
|----------|---------|------------|---------|
| **한-미 FTA** | **0%** | CTH (세번 변경 기준) | 자율 증명 |
| 한-EU FTA | 0% | CC (2단위 변경) | 인증 수출자 |
| 한-아세안 FTA | 5% | CTSH (6단위 변경) | 기관 발급 |
| 한-중 FTA | 단계 인하 | RVC 40% 이상 | 기관 발급 |

## 한-미 FTA 원산지 증명 절차

### Step 1: 원산지 기준 충족 여부 확인
CTH(Change of Tariff Heading) — HS 코드 앞 4자리 세번 변경 기준:
- 비원산지 재료의 HS 4단위가 최종 제품과 **달라야** 함
- 또는 역내 부가가치(RVC) **35% 이상** 충족

### Step 2: 원산지 증명서 작성
- 미국산: **자율 증명** (수출자/제조자가 직접 작성)
- Certificate of Origin (CO) 또는 Invoice Declaration 중 선택
- 영문으로 작성, 서명 및 날짜 필수

### Step 3: 증빙 서류 보관
- **원산지 소명 자료 3년 보관** 의무 (FTA 특례법 제15조)
- 원산지 확인서, BOM, 제조공정도 등

> ⚠️ FTA 세율 적용 오류 발견 시 **추징 + 가산세** (납부세액의 10~40%) 부과.  
> 복잡한 건은 **관세사** 또는 관세청 FTA포털(fta.go.kr) 상담 권장`,

  IMPORT_PROCEDURE: `수입 통관 절차를 단계별로 안내드리겠습니다.

## 일반 수입 통관 흐름

\`\`\`
입항 → 보세구역 반입 → 수입신고 → 세관 심사/검사 → 관세 납부 → 통관완료 → 반출
\`\`\`

## 단계별 상세 절차

### 1️⃣ 수입신고 (D-day)
- 관세사를 통해 **수입신고서 EDI 전송** (유니패스 시스템)
- **필수 서류**: 선하증권(B/L), 상업송장(Invoice), 포장명세서(Packing List)
- **선택 서류**: 원산지증명서(FTA 적용 시), 검사성적서, 허가서

### 2️⃣ 세관 심사 (당일 ~ 1일)
- **서류심사(P)**: 서류만으로 심사 완료 (약 1~3시간)
- **검사(C)**: C/S 시스템 선별 → 물품 직접 검사 (추가 1~3일)
- 검사 비율: 일반화물 약 15~20%, 위험화물 100%

### 3️⃣ 관세 납부 (심사 완료 후)
- 납부 기한: 관세 고지 후 **15일 이내**
- 납부 방법: 유니패스 전자납부, 인터넷 뱅킹, 신용카드
- **분할납부** 가능 (일정 요건 충족 시)

### 4️⃣ 반출 (납부 확인 후)
- 통관 완료 후 보세창고에서 반출
- **화물추적**: 유니패스 또는 운송사 시스템 실시간 확인

## 예상 소요 시간

| 구분 | 소요 시간 |
|------|---------|
| 일반 통관 (서류심사) | **1~3 영업일** |
| 검사 대상 선별 시 | **3~7 영업일** |
| 특송화물 (국제택배) | **당일 ~ 1 영업일** |
| 식품/의약품 (별도 검역) | **5~10 영업일** |`,

  GENERAL_INQUIRY: `관세 관련 일반 안내입니다.

## 관세청 주요 서비스

| 서비스 | 내용 | URL |
|--------|------|-----|
| **유니패스 (UNI-PASS)** | 수출입 통관 신고/조회 | unipass.customs.go.kr |
| **관세법령정보포털** | 법령·고시·예규 조회 | unipass.customs.go.kr |
| **품목분류 조회** | HS 코드 검색 | customs.go.kr |
| **FTA 포털** | FTA 협정세율 조회 | fta.go.kr |
| **환급시스템** | 관세환급 신청/조회 | customs.go.kr |

## 자주 묻는 질문

**Q: 개인통관 고유부호가 필요한가요?**
A: 개인이 해외직구 물품을 수입할 때 필요합니다. 관세청 홈페이지에서 무료 발급 가능.

**Q: 면세한도는 얼마인가요?**
A: 일반 수입 USD 150, 미국 발송 USD 200 (자가사용 목적 한정).

**Q: 관세 환급은 어떻게 받나요?**
A: 수출용 원재료로 사용한 물품에 대해 유니패스를 통해 환급 신청 가능.

더 구체적인 질문이 있으시면 말씀해 주세요.  
**HS 코드 조회**, **관세율 확인**, **FTA 적용 여부** 등 정확한 답변을 드릴 수 있습니다.`,
};

// ─────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────
function sendSSE(res, eventName, data) {
  res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function streamText(res, text, aborted, delayMs = 22) {
  // Split into ~3-6 word chunks for natural streaming pace
  const words = text.split(' ');
  const chunkSize = 4;
  for (let i = 0; i < words.length; i += chunkSize) {
    if (aborted.value) break;
    const chunk = words.slice(i, i + chunkSize).join(' ') + (i + chunkSize < words.length ? ' ' : '');
    sendSSE(res, 'token', { content: chunk });
    await sleep(delayMs);
  }
}

// ─────────────────────────────────────────────────────────────────
// Routes
// ─────────────────────────────────────────────────────────────────

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', sessions: sessions.size, uptime: process.uptime() });
});

// List sessions
app.get('/api/sessions', (_req, res) => {
  const list = Array.from(sessions.values())
    .map((s) => ({
      id: s.id,
      title: s.title,
      createdAt: s.createdAt,
      messageCount: s.messages.length,
      lastMessageAt:
        s.messages.length > 0
          ? s.messages[s.messages.length - 1].timestamp
          : s.createdAt,
    }))
    .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));
  res.json(list);
});

// Get session detail
app.get('/api/sessions/:id', (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  res.json(session);
});

// Delete session
app.delete('/api/sessions/:id', (req, res) => {
  sessions.delete(req.params.id);
  res.status(204).send();
});

// ─────────────────────────────────────────────────────────────────
// SSE Streaming Chat Endpoint
// POST /api/chat/stream
// ─────────────────────────────────────────────────────────────────
app.post('/api/chat/stream', async (req, res) => {
  const { message, sessionId } = req.body;

  // Input validation
  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ error: 'message 필드는 필수입니다.' });
  }
  if (message.trim().length > 4000) {
    return res.status(400).json({ error: '메시지는 4,000자를 초과할 수 없습니다.' });
  }

  // Sanitize — trim whitespace, limit length
  const sanitized = message.trim().slice(0, 4000);

  // SSE response headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
  res.flushHeaders();

  // Track client disconnect — use res.on('close'), NOT req.on('close')
  // req.close fires on request body end; res.close fires on actual client disconnect
  const aborted = { value: false };
  res.on('close', () => {
    aborted.value = true;
  });
  res.on('finish', () => {
    aborted.value = true;
  });

  // Resolve session
  const sid = (typeof sessionId === 'string' && sessionId.trim()) ? sessionId.trim() : uuidv4();
  let session = sessions.get(sid);
  if (!session) {
    session = {
      id: sid,
      title: sanitized.slice(0, 40) + (sanitized.length > 40 ? '…' : ''),
      createdAt: new Date().toISOString(),
      messages: [],
    };
    sessions.set(sid, session);
  }

  // Persist user message
  session.messages.push({
    role: 'user',
    content: sanitized,
    timestamp: new Date().toISOString(),
  });

  const startTime = Date.now();

  try {
    // ── Step 1: Intent Classification ─────────────────────────────
    await sleep(450);
    if (aborted.value) return res.end();

    const { intent, agent, confidence } = classifyIntent(sanitized);
    sendSSE(res, 'intent_classified', { intent, agent, confidence });

    // ── Step 2: Agent Selection ────────────────────────────────────
    await sleep(180);
    if (aborted.value) return res.end();

    sendSSE(res, 'agent_selected', { agent, model: 'gpt-4o' });

    // ── Step 3: RAG Retrieval ──────────────────────────────────────
    await sleep(620);
    if (aborted.value) return res.end();

    const ragDocs = Math.floor(Math.random() * 3) + 2; // 2~4 docs
    sendSSE(res, 'rag_retrieved', {
      documents: ragDocs,
      query: sanitized.slice(0, 80),
    });

    // ── Step 4: Stream Response ────────────────────────────────────
    await sleep(250);
    if (aborted.value) return res.end();

    const responseText = MOCK_RESPONSES[intent] ?? MOCK_RESPONSES.GENERAL_INQUIRY;
    await streamText(res, responseText, aborted);

    if (aborted.value) return res.end();

    // ── Done ───────────────────────────────────────────────────────
    const processingTime = Date.now() - startTime;
    sendSSE(res, 'done', {
      sessionId: sid,
      totalTokens: responseText.split(/\s+/).length,
      processingTime,
    });

    // Persist assistant response
    session.messages.push({
      role: 'assistant',
      content: responseText,
      timestamp: new Date().toISOString(),
      metadata: { intent, agent, confidence },
    });
  } catch (err) {
    console.error('[SSE Error]', err);
    if (!aborted.value) {
      sendSSE(res, 'error', { message: '서버 내부 오류가 발생했습니다.' });
    }
  } finally {
    res.end();
  }
});

// ─────────────────────────────────────────────────────────────────
// Start Server
// ─────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏛️  관세 AI Mock Server`);
  console.log(`   → http://localhost:${PORT}`);
  console.log(`   → SSE: POST http://localhost:${PORT}/api/chat/stream`);
  console.log(`   → Health: GET http://localhost:${PORT}/health\n`);
});

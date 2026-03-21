# ADHD Learning Arena - Architecture Documentation

> **Document Version**: 2.0.0  
> **Last Updated**: 2026-03-21  
> **Author**: Senior Software Architect

---

## 1. High-Level Overview

The **ADHD Learning Arena** is a multi-agent AI study tool designed specifically for ADHD learners. It employs a **courtroom metaphor** where specialized AI agents (Explainer, Skeptic, Chaos, RealWorld, Judge, Sarcastic, Memer) engage in structured debates to help users understand complex topics. The system combines real-time collaborative features with knowledge capture mechanisms, enabling users to interact with AI agents via `@mentions` while simultaneously capturing insights into persistent knowledge nodes.

### Key Architecture Achievements

| Phase | Implementation | Status |
|-------|----------------|--------|
| **P0 - Core Event Loop** | Multi-agent conversation engine with circular reference detection | ✅ Complete |
| **P1 - Service Layer** | Type-safe architecture with Strategy Pattern, Zod validation, custom errors | ✅ Complete |
| **P2 - Enhancements** | Zustand state management, error boundaries, rate limiting, UI library | ✅ Complete |

---

## 2. System Architecture

### 2.1 Architectural Style

| Characteristic | Implementation |
|----------------|----------------|
| **Pattern** | Service-Oriented Full-Stack Web Application |
| **Rendering** | Hybrid SSR (Server-Side Rendering) + CSR (Client-Side Rendering) |
| **Communication** | Event-Driven (WebSocket via Supabase Realtime) |
| **Data Flow** | Unidirectional with Real-time Synchronization |
| **State Management** | Zustand (client) + Service Layer (server) |

### 2.2 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────────┐  │
│  │   Arena Page    │  │   Chat Feed     │  │      Notes/Doodle View      │  │
│  │  (Orchestrator) │  │  (Real-time UI) │  │    (Knowledge Capture)      │  │
│  └────────┬────────┘  └────────┬────────┘  └─────────────────────────────┘  │
│           │                    │                                            │
│  ┌────────▼────────────────────▼────────────────────────────────────────┐   │
│  │                        ZUSTAND STORE                                  │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────────┐   │   │
│  │  │  Chat Slice  │  │   UI Slice   │  │       User Slice         │   │   │
│  │  │  - events    │  │  - toasts    │  │   - preferences          │   │   │
│  │  │  - sessions  │  │  - sidebar   │  │   - settings             │   │   │
│  │  └──────────────┘  └──────────────┘  └──────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                            │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      CUSTOM HOOKS                                    │   │
│  │  ┌────────────────────┐  ┌────────────────────┐                    │   │
│  │  │ useRealtimeSubscription │  │   useEventLoop      │                    │   │
│  │  │  - Supabase realtime    │  │  - Conversation flow │                    │   │
│  │  └────────────────────┘  └────────────────────┘                    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ HTTP POST
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API LAYER                                       │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    Next.js API Routes (/app/api)                      │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │  POST /api/chat           │  GET /api/chat                     │  │  │
│  │  │  • Zod Validation         │  • Rate Limiting                   │  │  │
│  │  │  • Event Loop Service     │  • Message History                 │  │  │
│  │  │  • Multi-Agent Routing    │  • Session Retrieval               │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
              ┌─────────────────────┼─────────────────────┐
              │                     │                     │
              ▼                     ▼                     ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│    SERVICE LAYER    │ │     Supabase        │ │    PostgreSQL       │
│                     │ │   (SSR Client)      │ │   (Realtime DB)     │
│ ┌─────────────────┐ │ │                     │ │                     │
│ │ EventLoopService│ │ │  • Authentication   │ │  • raw_debates      │
│ │ AIService       │ │ │  • RLS Policies     │ │  • knowledge_nodes  │
│ │ AgentRouter     │ │ │  • Realtime Subs    │ │  • sessions         │
│ │ EventRepository │ │ │                     │ │                     │
│ └─────────────────┘ │ │                     │ │                     │
└──────────┬──────────┘ └─────────────────────┘ └─────────────────────┘
           │
     ┌─────┴─────┬───────────────┬───────────────┐
     │           │               │               │
     ▼           ▼               ▼               ▼
┌─────────┐ ┌─────────┐ ┌─────────────┐ ┌─────────────┐
│ Gemini  │ │  Kimi   │ │   NVIDIA    │ │  Supabase   │
│ Reactors│ │ Thinkers│ │ Visual Guy  │ │   Storage   │
│FlashLite│ │ moonshot│ │   FLUX.1    │ │ arena-media │
└────┬────┘ └────┬────┘ └──────┬──────┘ └──────┬──────┘
     │           │             │               │
     │    @Explainer           │               │
     │    @Skeptic      @Judge │         @Memer│
     │    @RealWorld    @Chaos │               │
     │                @Sarcastic│               │
     │                         │               │
     └─────────────────────────┴───────────────┘
```

---

## 3. Service Layer Architecture (P1)

The service layer provides a clean separation of concerns and enables testability.

### 3.1 Directory Structure

```
src/services/
├── ai/
│   ├── provider-ai-service.ts # Multi-provider AI routing (Gemini/Kimi)
│   ├── memer-service.ts      # Image generation (Gemini + NVIDIA + Supabase)
│   └── token-counter.ts      # Token usage tracking
├── chat/
│   └── agent-router.ts       # Strategy Pattern implementation
├── event-loop/
│   └── event-loop.service.ts # P0 - Core conversation engine
└── persistence/
    └── event-repository.ts   # Database operations
```

### 3.2 Event Loop Service (P0)

The core multi-agent conversation engine implementing an event-driven architecture.

```typescript
// Key Features:
// - Multi-turn conversations with @mention chaining
// - Circular reference detection (A→B→A pattern)
// - Agent visit limiting (max 3 visits per agent)
// - Real-time persistence

class EventLoopService {
  private state: EventLoopState;
  
  async start(
    userMessage: string,
    initialTaggedAgents: AgentRole[]
  ): Promise<{ events: ConversationEvent[]; summary: ConversationSummary }>
}
```

### 3.3 AI Service

Abstracts LLM providers with unified interface supporting OpenAI, NVIDIA, Kimi, and Gemini.

```typescript
interface GenerateResult {
  content: string;
  tokensUsed: number;
  finishReason: string;
  latencyMs: number;
}

class AIService {
  async generateResponse(
    config: AgentConfig,
    userMessage: string,
    context: string
  ): Promise<GenerateResult>
}
```

### 3.4 Agent Router (Strategy Pattern)

Implements the Strategy Pattern for agent selection based on message content.

```typescript
abstract class BaseStrategy implements AgentStrategy {
  abstract getConfig(): AgentConfig;
  shouldHandle(message: string): boolean;
}

class ExplainerStrategy extends BaseStrategy { ... }
class SkepticStrategy extends BaseStrategy { ... }
class ChaosStrategy extends BaseStrategy { ... }
class RealWorldStrategy extends BaseStrategy { ... }
class JudgeStrategy extends BaseStrategy { ... }
class SarcasticStrategy extends BaseStrategy { ... }
class MemerStrategy extends BaseStrategy { ... }
```

**Routing Logic:**
1. Check for explicit `@mentions` first
2. Use heuristic matching via `shouldHandle()`
3. Default to `ExplainerStrategy`

---

## 4. State Management (P2)

### 4.1 Zustand Store Architecture

```
src/stores/
├── root-store.ts             # Store composition with middleware
└── slices/
    ├── chat-slice.ts         # Chat/conversation state
    ├── ui-slice.ts           # UI state (modals, toasts)
    └── user-slice.ts         # User preferences
```

### 4.2 Store Features

| Feature | Implementation |
|---------|----------------|
| **Persistence** | `persist` middleware for user preferences |
| **DevTools** | Redux DevTools integration |
| **Selectors** | Optimized selector hooks for performance |

### 4.3 Chat Slice

```typescript
interface ChatSlice {
  activeSessionId: string | null;
  events: Map<string, ConversationEvent[]>;
  isProcessing: boolean;
  currentTurn: number;
  maxTurns: number;
  
  // Actions
  setActiveSession: (id: string) => void;
  addEvent: (sessionId: string, event: ConversationEvent) => void;
  getAgentStats: (sessionId: string) => Map<AgentRole, number>;
}
```

---

## 5. Component Architecture

### 5.1 Presentation Layer

| Component | Type | Pattern | Responsibility |
|-----------|------|---------|----------------|
| `ChatFeed` | Client | Container/Presentational | Real-time message display, auto-scroll |
| `MentionInput` | Client | Command Pattern | @mention autocomplete, keyboard navigation |
| `NotesView` | Client | Filter Pattern | Knowledge node display, search |
| `DoodlePad` | Client | Memento Pattern | Canvas drawing, undo/redo |

### 5.2 Error Boundaries (P2)

```typescript
// src/components/error/
├── ErrorBoundary.tsx      # Generic error boundary
└── ChatErrorBoundary.tsx  # Chat-specific boundary
```

**Features:**
- Error recovery with "Try Again" button
- Stack trace display in development
- Sentry integration placeholder

### 5.3 UI Component Library (P2)

```typescript
// src/components/ui/
├── Button.tsx   # CVA-based with variants (primary, secondary, ghost, danger)
└── Input.tsx    # With label and error support
```

---

## 6. Data Models & Validation

### 6.1 Type System (P1)

Consolidated types with single source of truth:

```typescript
// src/types/agent.ts
export type AgentRole = 'Explainer' | 'Skeptic' | 'Chaos' | 'RealWorld' | 'Judge' | 'Sarcastic' | 'Memer' | 'User';

export interface AgentConfig {
  role: AgentRole;
  systemPrompt: string;
  temperature: number;
  icon: string;
  color: string;
  description: string;
}

export interface AgentStrategy {
  getConfig(): AgentConfig;
  shouldHandle(message: string): boolean;
}
```

### 6.2 Zod Validation (P1)

```typescript
// src/utils/validators/chat-schema.ts
export const ChatMessageSchema = z.object({
  message: z.string().min(1).max(4000),
  sessionId: z.string().min(1).default('default-session'),
  taggedAgents: z.array(AgentRoleSchema).optional().default([]),
  maxTurns: z.number().min(1).max(20).optional().default(10),
});
```

### 6.3 Database Schema

**Table: `raw_debates`**
| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| `id` | UUID | PK | Unique identifier |
| `session_id` | TEXT | NOT NULL, INDEX | Session isolation |
| `agent_role` | TEXT | CHECK (enum) | Agent discriminator |
| `content` | TEXT | NOT NULL | Message body |
| `tagged_agents` | TEXT[] | DEFAULT '{}' | Mention metadata |
| `turn_number` | INTEGER | | Conversation turn |
| `event_id` | UUID | | Event tracking |
| `in_response_to` | UUID | | Threading |
| `metadata` | JSONB | | Processing info |

**Table: `conversation_sessions`**
| Column | Type | Purpose |
|--------|------|---------|
| `session_id` | TEXT | PK, session identifier |
| `status` | TEXT | active/completed/max_turns_reached/error |
| `max_turns` | INTEGER | Configured limit |
| `current_turn` | INTEGER | Current progress |

---

## 7. External Integrations

### 7.1 Multi-Provider AI Architecture

The system uses a **provider-assigned architecture** where each agent is mapped to a specific AI provider based on their role characteristics:

#### Provider Teams

| Team | Provider | Model | Assigned Agents | Characteristics |
|------|----------|-------|-----------------|-----------------|
| **The Reactors** | Gemini (Google) | 2.5 Flash Lite | @Explainer, @Skeptic, @RealWorld | Fast, responsive, great for quick interactions |
| **The Thinkers** | Kimi (Moonshot) | moonshot-v1-8k | @Judge, @Chaos, @Sarcastic | Deep reasoning, creative, nuanced responses |
| **The Visual Guy** | NVIDIA NIM | FLUX.1 | @Memer | Image generation only |

#### Provider Configuration

| Provider | Environment Variables | Base URL |
|----------|----------------------|----------|
| **Gemini (Google)** | `GEMINI_API_KEY_1`, `GEMINI_API_KEY_2` | https://generativelanguage.googleapis.com |
| **Kimi (Moonshot)** | `KIMI_API_KEY_1`, `KIMI_API_KEY_2` | https://api.moonshot.cn/v1 |
| **NVIDIA NIM** | `NVIDIA_FLUX_API_KEY_1`, `NVIDIA_FLUX_API_KEY_2` | https://ai.api.nvidia.com/v1 |

#### Memer Agent Special Architecture

The @Memer agent has a unique two-step architecture:
1. **Prompt Optimization**: Uses Gemini 2.5 Flash Lite to convert user context into optimized image prompts
2. **Image Generation**: Uses NVIDIA NIM FLUX.1 to generate the actual image
3. **Storage**: Images are uploaded to Supabase Storage (arena-media bucket), NOT stored as base64 in the database
4. **Response**: Returns markdown: `![Generated Visual](https://...)`

```typescript
// Provider-Aware Service
class ProviderAIService {
  private agentProviderMap = new Map<AgentRole, string>([
    ['Explainer', 'gemini'],
    ['Skeptic', 'gemini'],
    ['RealWorld', 'gemini'],
    ['Judge', 'kimi'],
    ['Chaos', 'kimi'],
    ['Sarcastic', 'kimi'],
    // Memer is handled separately by MemerService
  ]);
}
```

### 7.2 Rate Limiting (P2)

Upstash Redis-based rate limiting with tiered limits:

```typescript
// src/lib/rate-limit.ts
const rateLimits = {
  chat: new Ratelimit({
    limiter: Ratelimit.slidingWindow(5, '1 m'),    // 5 req/min
  }),
  read: new Ratelimit({
    limiter: Ratelimit.slidingWindow(100, '1 m'),  // 100 req/min
  }),
  general: new Ratelimit({
    limiter: Ratelimit.slidingWindow(1000, '10 m'), // 1000 req/10min
  }),
};
```

### 7.3 Supabase Realtime

| Feature | Implementation |
|---------|----------------|
| **Database** | PostgreSQL 15+ |
| **Realtime** | WebSocket subscriptions with CDC |
| **Client** | `@supabase/ssr` for Next.js App Router |

---

## 8. Error Handling Framework (P1/P2)

### 8.1 Custom Error Classes

```typescript
// src/utils/errors/AppError.ts
export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly isOperational: boolean;
}

export class AIServiceError extends AppError { ... }
export class ValidationError extends AppError { ... }
export class PersistenceError extends AppError { ... }
export class EventLoopError extends AppError { ... }
```

### 8.2 Error Handling Strategy

| Layer | Strategy | Implementation |
|-------|----------|----------------|
| **API Routes** | Structured error responses | `{ success: false, error: string, code: ErrorCode }` |
| **Service Layer** | Custom error classes | Throw `AppError` subclasses |
| **Client** | Error boundaries + toast notifications | Zustand UI slice |
| **Validation** | Zod schema validation | 400 response with field errors |

---

## 9. Custom Hooks (P1/P2)

### 9.1 useRealtimeSubscription

Subscribes to Supabase real-time changes with automatic revalidation.

```typescript
function useRealtimeSubscription<T extends { id: string }>(
  table: string,
  options?: { event?: RealtimeEvent; filter?: { column: string; value: string } }
): { data: T[]; loading: boolean; error: Error | null; refetch: () => void }
```

### 9.2 useEventLoop

Manages multi-agent conversations with progress tracking.

```typescript
function useEventLoop(
  sessionId: string,
  options?: { maxTurns?: number }
): {
  startConversation: (message: string, taggedAgents?: AgentRole[]) => Promise<void>;
  isProcessing: boolean;
  progress: { current: number; total: number };
  lastSummary: ConversationSummary | null;
  error: string | null;
}
```

### 9.3 useOnlineStatus (P2)

Detects browser online/offline status for PWA features.

---

## 10. Security & Production Features

### 10.1 Security Checklist

| Feature | Status | Implementation |
|---------|--------|----------------|
| **Input Validation** | ✅ | Zod schemas for all API inputs |
| **Rate Limiting** | ✅ | Upstash Redis per-endpoint limits |
| **Error Boundaries** | ✅ | React Error Boundaries for resilience |
| **Authentication** | ⚠️ | Open RLS policies (needs auth) |
| **XSS Protection** | ⚠️ | Needs DOMPurify for HTML content |

### 10.2 Analytics (P2)

```typescript
// src/lib/analytics.ts
analytics.track('conversation_started', { sessionId, agents });
analytics.track('agent_response', { agent, turn, latencyMs, tokensUsed });
```

**Features:**
- Event queue with batch flushing
- Immediate flush for critical events
- Offline support with retry

---

## 11. Development Workflow

### 11.1 Build Pipeline

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server (HMR) |
| `npm run build` | Production build |
| `npm run type-check` | TypeScript validation |
| `npm run lint` | ESLint checks |

### 11.2 Environment Variables

```env
# Required
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY

# AI Providers (at least one)
OPENAI_API_KEY
KIMI_API_KEY_1
GEMINI_API_KEY_1
NVIDIA_API_KEY

# Rate Limiting
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN

# Optional
PRIMARY_PROVIDER=kimi
SECONDARY_PROVIDER=gemini
TERTIARY_PROVIDER=openai
DEBUG=false
```

---

## 12. File Structure

```
src/
├── app/
│   ├── api/chat/route.ts      # AI chat API with validation
│   ├── arena/page.tsx         # Main application page
│   ├── layout.tsx             # Root layout
│   └── globals.css            # Global styles
├── components/
│   ├── Courtroom/
│   │   ├── ChatFeed.tsx       # Real-time chat display
│   │   └── MentionInput.tsx   # @mention input
│   ├── Tutor/
│   │   └── NotesView.tsx      # Knowledge nodes
│   ├── Capture/
│   │   └── DoodlePad.tsx      # Canvas drawing
│   ├── error/                 # Error boundaries (P2)
│   │   ├── ErrorBoundary.tsx
│   │   └── ChatErrorBoundary.tsx
│   └── ui/                    # UI library (P2)
│       ├── Button.tsx
│       └── Input.tsx
├── hooks/
│   ├── useEventLoop.ts        # Conversation management
│   ├── useRealtimeSubscription.ts  # Supabase realtime
│   └── useOnlineStatus.ts     # PWA offline detection (P2)
├── lib/
│   ├── analytics.ts           # Analytics service (P2)
│   ├── rate-limit.ts          # Rate limiting (P2)
│   └── middleware/
│       └── with-rate-limit.ts # Rate limit middleware
├── services/                  # Service layer (P1)
│   ├── ai/
│   │   ├── ai-service.ts
│   │   └── token-counter.ts
│   ├── chat/
│   │   └── agent-router.ts
│   ├── event-loop/
│   │   └── event-loop.service.ts
│   └── persistence/
│       └── event-repository.ts
├── stores/                    # Zustand state (P2)
│   ├── root-store.ts
│   └── slices/
│       ├── chat-slice.ts
│       ├── ui-slice.ts
│       └── user-slice.ts
├── types/
│   ├── agent.ts               # Agent types
│   └── events.ts              # Event types
├── utils/
│   ├── errors/
│   │   └── AppError.ts        # Error classes (P1)
│   ├── validators/
│   │   └── chat-schema.ts     # Zod schemas (P1)
│   └── supabase/
│       ├── client.ts
│       ├── server.ts
│       └── database.types.ts
```

---

## 13. Technology Matrix

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Framework | Next.js | 16.2.1 | React framework with App Router |
| Language | TypeScript | 5.9.x | Type safety |
| Styling | Tailwind CSS | 4.2.x | Utility-first CSS |
| UI Library | React | 19.2.x | Component library |
| Icons | Lucide React | 0.469.0 | Iconography |
| Database | Supabase | ^2.47.10 | PostgreSQL + Realtime |
| AI SDK | OpenAI | ^4.77.0 | LLM integration |
| State | Zustand | ^5.x | State management |
| Validation | Zod | ^3.24.0 | Schema validation |
| Rate Limit | @upstash/ratelimit | ^2.x | Rate limiting |

---

## 14. Implementation Checklist

### P0 - Core Event Loop ✅
- [x] EventLoopService with multi-agent support
- [x] Circular reference detection
- [x] Agent visit limiting
- [x] Real-time persistence

### P1 - Essential Upgrades ✅
- [x] Service layer architecture
- [x] AIService with token tracking
- [x] AgentRouter with Strategy Pattern
- [x] EventRepository
- [x] Zod validation schemas
- [x] Custom error classes
- [x] useRealtimeSubscription hook
- [x] useEventLoop hook

### P2 - Enhancements ✅
- [x] Zustand store with slices
- [x] Error boundary components
- [x] UI component library
- [x] Rate limiting (Upstash)
- [x] Analytics service
- [x] useOnlineStatus hook

---

**End of Document**

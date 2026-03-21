# P1 Essential Upgrades - Service Layer & Type Safety

> **Priority**: ESSENTIAL - Implement after P0 Event Loop  
> **Status**: Required for production stability  
> **Est. Effort**: 3-4 days (parallelizable)

---

## 1. Service Layer Architecture

### 1.1 Directory Structure

```
src/
├── services/
│   ├── event-loop/           # P0 - Already implemented
│   │   └── event-loop.service.ts
│   ├── ai/
│   │   ├── provider-ai-service.ts  # Multi-provider AI routing (Gemini/Kimi)
│   │   ├── memer-service.ts        # Image generation (Gemini + NVIDIA)
│   │   └── token-counter.ts        # Token usage tracking
│   ├── chat/
│   │   ├── agent-router.ts   # Strategy pattern
│   │   └── conversation-context.ts
│   ├── knowledge/
│   │   └── knowledge-service.ts
│   └── persistence/
│       └── event-repository.ts
```

### 1.2 Provider-Aware AI Service

```typescript
// src/services/ai/provider-ai-service.ts

import { AgentConfig, AgentRole } from '@/types/agent';

interface GenerateResult {
  content: string;
  tokensUsed: number;
  provider: string;  // 'gemini' | 'kimi'
  model: string;
}

class ProviderAIService {
  // The Reactors (Gemini 2.5 Flash Lite): Fast, responsive
  // The Thinkers (Kimi): Deep reasoning, creative
  private agentProviderMap = new Map<AgentRole, string>([
    ['Explainer', 'gemini'],
    ['Skeptic', 'gemini'],
    ['RealWorld', 'gemini'],
    ['Judge', 'kimi'],
    ['Chaos', 'kimi'],
    ['Sarcastic', 'kimi'],
  ]);
}

interface GenerateOptions {
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
}

interface GenerateResult {
  content: string;
  tokensUsed: number;
  finishReason: string;
  latencyMs: number;
}

export class AIService {
  private client: OpenAI;
  private tokenCounter: TokenCounter;
  
  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY!,
      baseURL: process.env.OPENAI_BASE_URL,
    });
    this.tokenCounter = new TokenCounter();
  }
  
  async generateResponse(
    config: AgentConfig,
    userMessage: string,
    context: string,
    options: GenerateOptions = {}
  ): Promise<GenerateResult> {
    const startTime = Date.now();
    
    const systemPrompt = this.buildSystemPrompt(config, context);
    
    const response = await this.client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature: options.temperature ?? config.temperature ?? 0.8,
      max_tokens: options.maxTokens ?? 1000,
    });
    
    const content = response.choices[0]?.message?.content || '';
    const tokensUsed = response.usage?.total_tokens || 
      this.tokenCounter.estimate(systemPrompt + userMessage + content);
    
    return {
      content,
      tokensUsed,
      finishReason: response.choices[0]?.finish_reason || 'unknown',
      latencyMs: Date.now() - startTime,
    };
  }
  
  private buildSystemPrompt(config: AgentConfig, context: string): string {
    return `${config.systemPrompt}

CONVERSATION CONTEXT (previous messages):
${context}

IMPORTANT: If you want another agent to respond after you, mention them with @AgentName.
Available agents: @Explainer, @Skeptic, @Chaos, @RealWorld, @Judge, @Sarcastic, @Memer`;
  }
}
```

### 1.3 Agent Router with Strategy Pattern

```typescript
// src/services/chat/agent-router.ts

import { AgentRole, AgentConfig, AgentStrategy } from '@/types/agent';

export class AgentRouter {
  private strategies: Map<AgentRole, AgentStrategy>;
  
  constructor() {
    this.strategies = new Map([
      ['Explainer', new ExplainerStrategy()],
      ['Skeptic', new SkepticStrategy()],
      ['Chaos', new ChaosStrategy()],
      ['RealWorld', new RealWorldStrategy()],
      ['Judge', new JudgeStrategy()],
    ]);
  }
  
  getConfig(role: AgentRole): AgentConfig {
    return this.strategies.get(role)!.getConfig();
  }
  
  route(message: string): AgentConfig {
    const lowerMessage = message.toLowerCase();
    
    // Check for explicit mentions
    for (const [role, strategy] of this.strategies) {
      if (lowerMessage.includes(`@${role.toLowerCase()}`)) {
        return strategy.getConfig();
      }
    }
    
    // Use heuristic routing
    return this.heuristicRoute(lowerMessage);
  }
  
  extractMentions(message: string): AgentRole[] {
    const pattern = /@(Explainer|Skeptic|Chaos|RealWorld|Judge)/gi;
    const matches = [...message.matchAll(pattern)];
    return [...new Set(matches.map(m => m[1] as AgentRole))];
  }
  
  private heuristicRoute(message: string): AgentConfig {
    if (message.includes('?') || message.includes('how') || message.includes('why')) {
      return this.strategies.get('Explainer')!.getConfig();
    }
    if (message.includes('example') || message.includes('practical')) {
      return this.strategies.get('RealWorld')!.getConfig();
    }
    return this.strategies.get('Explainer')!.getConfig();
  }
}

// Strategy implementations
abstract class BaseStrategy implements AgentStrategy {
  abstract getConfig(): AgentConfig;
}

class ExplainerStrategy extends BaseStrategy {
  getConfig(): AgentConfig {
    return {
      role: 'Explainer',
      systemPrompt: `You are the Explainer...`,
      temperature: 0.7,
      icon: 'Lightbulb',
      color: 'emerald',
      description: 'Breaks down complex topics',
    };
  }
}

// ... other strategies
```

### 1.4 Repository Pattern for Persistence

```typescript
// src/services/persistence/event-repository.ts

import { createClient } from '@/lib/supabase/server';
import { ConversationEvent } from '@/types/events';

export class EventRepository {
  async save(event: ConversationEvent): Promise<void> {
    const supabase = await createClient();
    
    const { error } = await supabase.from('raw_debates').insert({
      session_id: event.sessionId,
      agent_role: event.payload.agentRole,
      content: event.payload.content,
      tagged_agents: event.payload.taggedAgents,
      turn_number: event.turn,
      event_id: event.id,
      in_response_to: event.payload.inResponseTo,
      metadata: {
        ...event.metadata,
        type: event.type,
      },
    });
    
    if (error) {
      throw new PersistenceError(`Failed to save event: ${error.message}`);
    }
  }
  
  async getBySession(sessionId: string): Promise<ConversationEvent[]> {
    const supabase = await createClient();
    
    const { data, error } = await supabase
      .from('raw_debates')
      .select('*')
      .eq('session_id', sessionId)
      .order('turn_number', { ascending: true });
    
    if (error) {
      throw new PersistenceError(`Failed to fetch events: ${error.message}`);
    }
    
    return (data || []).map(this.mapToEvent);
  }
  
  private mapToEvent(row: any): ConversationEvent {
    return {
      id: row.event_id,
      type: row.metadata?.type || 'AGENT_RESPONSE',
      sessionId: row.session_id,
      turn: row.turn_number,
      payload: {
        agentRole: row.agent_role,
        content: row.content,
        taggedAgents: row.tagged_agents,
        inResponseTo: row.in_response_to,
      },
      metadata: row.metadata,
    };
  }
}

class PersistenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PersistenceError';
  }
}
```

---

## 2. Input Validation with Zod

### 2.1 Schema Definitions

```typescript
// src/utils/validators/chat-schema.ts

import { z } from 'zod';
import { AgentRole } from '@/types/agent';

export const AgentRoleSchema = z.enum([
  'Explainer',
  'Skeptic', 
  'Chaos',
  'RealWorld',
  'Judge',
  'Sarcastic',
  'Memer',
  'User',
]);

export const ChatMessageSchema = z.object({
  message: z
    .string()
    .min(1, 'Message cannot be empty')
    .max(4000, 'Message too long (max 4000 characters)'),
  sessionId: z
    .string()
    .min(1)
    .default('default-session'),
  taggedAgents: z
    .array(AgentRoleSchema)
    .optional()
    .default([]),
  maxTurns: z
    .number()
    .min(1)
    .max(20)
    .optional()
    .default(10),
});

export const ChatResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    events: z.array(z.any()), // ConversationEvent array
    summary: z.object({
      totalTurns: z.number(),
      agentsInvolved: z.array(z.string()),
      completed: z.boolean(),
    }),
  }).optional(),
  error: z.string().optional(),
  code: z.string().optional(),
});

export type ChatMessageInput = z.infer<typeof ChatMessageSchema>;
export type ChatResponseOutput = z.infer<typeof ChatResponseSchema>;
```

### 2.2 Middleware Integration

```typescript
// src/lib/middleware/validate.ts

import { z } from 'zod';
import { NextRequest, NextResponse } from 'next/server';

export function validateBody<T>(schema: z.ZodSchema<T>) {
  return async (request: NextRequest, handler: (data: T) => Promise<Response>) => {
    try {
      const body = await request.json();
      const parsed = schema.parse(body);
      return handler(parsed);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          {
            error: 'Validation failed',
            details: error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }
      throw error;
    }
  };
}
```

---

## 3. Error Handling Framework

### 3.1 Custom Error Classes

```typescript
// src/utils/errors/AppError.ts

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'AI_SERVICE_ERROR'
  | 'PERSISTENCE_ERROR'
  | 'RATE_LIMIT_ERROR'
  | 'CIRCULAR_REFERENCE'
  | 'MAX_TURNS_REACHED'
  | 'UNAUTHORIZED'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  
  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true
  ) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class AIServiceError extends AppError {
  constructor(message: string, originalError?: Error) {
    super('AI_SERVICE_ERROR', message, 502, true);
    if (originalError) {
      this.stack += '\nCaused by: ' + originalError.stack;
    }
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message, 400, true);
  }
}
```

### 3.2 Error Middleware

```typescript
// src/lib/middleware/error-handler.ts

import { NextResponse } from 'next/server';
import { AppError } from '@/utils/errors/AppError';

export function handleError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      },
      { status: error.statusCode }
    );
  }
  
  // Unknown error - don't leak details in production
  console.error('Unhandled error:', error);
  
  return NextResponse.json(
    {
      error: 'Internal server error',
      code: 'INTERNAL_ERROR',
    },
    { status: 500 }
  );
}
```

---

## 4. Custom Hooks for Data Management

### 4.1 Real-time Hook

```typescript
// src/hooks/useRealtimeSubscription.ts

import { useEffect, useState, useCallback } from 'react';
import { getBrowserClient } from '@/lib/supabase/client';
import { RealtimeChannel } from '@supabase/supabase-js';

type RealtimeEvent = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

interface UseRealtimeOptions {
  event?: RealtimeEvent;
  filter?: {
    column: string;
    value: string;
  };
}

export function useRealtimeSubscription<T extends { id: string }>(
  table: string,
  options: UseRealtimeOptions = {}
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  
  const fetchInitial = useCallback(async () => {
    try {
      const supabase = getBrowserClient();
      let query = supabase.from(table).select('*');
      
      if (options.filter) {
        query = query.eq(options.filter.column, options.filter.value);
      }
      
      const { data: initialData, error: fetchError } = await query;
      
      if (fetchError) throw fetchError;
      setData(initialData || []);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fetch failed'));
    }
  }, [table, options.filter?.column, options.filter?.value]);
  
  useEffect(() => {
    fetchInitial();
    
    const supabase = getBrowserClient();
    const channelName = `${table}:${options.filter?.value || 'all'}`;
    
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', {
        event: options.event || '*',
        schema: 'public',
        table,
        filter: options.filter 
          ? `${options.filter.column}=eq.${options.filter.value}` 
          : undefined,
      }, (payload) => {
        setData((prev) => {
          switch (payload.eventType) {
            case 'INSERT':
              if (prev.some(item => item.id === payload.new.id)) return prev;
              return [...prev, payload.new as T];
              
            case 'UPDATE':
              return prev.map(item =>
                item.id === payload.new.id ? (payload.new as T) : item
              );
              
            case 'DELETE':
              return prev.filter(item => item.id !== payload.old.id);
              
            default:
              return prev;
          }
        });
      })
      .subscribe();
    
    setLoading(false);
    
    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, options.event, options.filter?.column, options.filter?.value]);
  
  return { data, loading, error, refetch: fetchInitial };
}
```

### 4.2 Event Loop Hook

```typescript
// src/hooks/useEventLoop.ts

import { useState, useCallback } from 'react';
import { ConversationEvent } from '@/types/events';

interface UseEventLoopOptions {
  maxTurns?: number;
}

interface ConversationSummary {
  totalTurns: number;
  agentsInvolved: string[];
  completed: boolean;
}

export function useEventLoop(sessionId: string, options: UseEventLoopOptions = {}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [lastSummary, setLastSummary] = useState<ConversationSummary | null>(null);
  
  const startConversation = useCallback(async (
    message: string,
    taggedAgents: string[] = []
  ): Promise<void> {
    setIsProcessing(true);
    setProgress({ current: 0, total: options.maxTurns || 10 });
    
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          sessionId,
          taggedAgents,
          maxTurns: options.maxTurns || 10,
        }),
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Conversation failed');
      }
      
      setLastSummary(result.data.summary);
      
    } finally {
      setIsProcessing(false);
      setProgress({ current: 0, total: 0 });
    }
  }, [sessionId, options.maxTurns]);
  
  return {
    startConversation,
    isProcessing,
    progress,
    lastSummary,
  };
}
```

---

## 5. Component Architecture Improvements

### 5.1 Split Large Components

```typescript
// src/components/courtroom/ChatFeed/ChatMessage.tsx

import { memo } from 'react';
import { AgentConfig } from '@/types/agent';
import { formatTime } from '@/utils/format';

interface ChatMessageProps {
  id: string;
  agentRole: string;
  content: string;
  createdAt: string;
  taggedAgents: string[];
  isUser: boolean;
  config: AgentConfig;
}

export const ChatMessage = memo(function ChatMessage({
  agentRole,
  content,
  createdAt,
  taggedAgents,
  isUser,
  config,
}: ChatMessageProps) {
  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <AgentAvatar config={config} />
      <MessageBubble isUser={isUser}>
        <MessageHeader 
          agentRole={agentRole} 
          timestamp={createdAt}
          config={config}
        />
        <MessageContent content={content} />
        {taggedAgents.length > 0 && <TagList tags={taggedAgents} />}
      </MessageBubble>
    </div>
  );
});

// Sub-components in same file or separate files
function AgentAvatar({ config }: { config: AgentConfig }) {
  return (
    <div className={`w-8 h-8 rounded-full ${config.bgColor} ${config.borderColor}`}>
      <config.icon className="w-4 h-4" />
    </div>
  );
}

function MessageContent({ content }: { content: string }) {
  // Use sanitized HTML or markdown renderer
  return <div className="prose prose-invert" dangerouslySetInnerHTML={{ __html: content }} />;
}
```

### 5.2 Container/Presentational Pattern

```typescript
// src/components/courtroom/ChatFeed/index.tsx (Container)

'use client';

import { useRealtimeSubscription } from '@/hooks/useRealtimeSubscription';
import { useEventLoop } from '@/hooks/useEventLoop';
import { ChatMessage } from './ChatMessage';
import { ChatHeader } from './ChatHeader';
import { EmptyState } from './EmptyState';
import { LoadingState } from './LoadingState';
import { ErrorState } from './ErrorState';
import { getAgentConfig } from '@/lib/agents';
import { ConversationEvent } from '@/types/events';

interface ChatFeedProps {
  sessionId: string;
}

export function ChatFeed({ sessionId }: ChatFeedProps) {
  const { data: events, loading, error } = useRealtimeSubscription<ConversationEvent>(
    'raw_debates',
    { filter: { column: 'session_id', value: sessionId } }
  );
  
  const { isProcessing, progress } = useEventLoop(sessionId);
  
  if (loading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;
  
  const agentEvents = events.filter(e => e.payload.agentRole !== 'User');
  
  return (
    <div className="flex flex-col h-full">
      <ChatHeader 
        messageCount={agentEvents.length}
        isProcessing={isProcessing}
        progress={progress}
      />
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {events.length === 0 ? (
          <EmptyState />
        ) : (
          events.map(event => (
            <ChatMessage
              key={event.id}
              id={event.id}
              agentRole={event.payload.agentRole}
              content={event.payload.content}
              createdAt={event.metadata.timestamp}
              taggedAgents={event.payload.taggedAgents}
              isUser={event.payload.agentRole === 'User'}
              config={getAgentConfig(event.payload.agentRole)}
            />
          ))
        )}
      </div>
    </div>
  );
}
```

---

## 6. Testing Infrastructure

```typescript
// src/services/__tests__/event-loop.test.ts

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventLoopService } from '../event-loop/event-loop.service';

// Mock Provider AIService
vi.mock('@/services/ai/provider-ai-service', () => ({
  ProviderAIService: vi.fn().mockImplementation(() => ({
    generateResponse: vi.fn().mockResolvedValue({
      content: 'Mock response',
      tokensUsed: 100,
      finishReason: 'stop',
      latencyMs: 500,
      provider: 'gemini',
      model: 'gemini-2.5-flash-lite',
    }),
  })),
}));

describe('EventLoopService', () => {
  let service: EventLoopService;
  
  beforeEach(() => {
    service = new EventLoopService('test-session', 5);
  });
  
  it('completes single-turn conversation', async () => {
    const events = await service.start('Hello', []);
    expect(events.some(e => e.type === 'CONVERSATION_COMPLETE')).toBe(true);
  });
  
  it('respects max turns limit', async () => {
    // Mock to always mention another agent
    const events = await service.start('@Explainer test', ['Explainer']);
    
    const agentResponses = events.filter(e => e.type === 'AGENT_RESPONSE');
    expect(agentResponses.length).toBeLessThanOrEqual(5);
    expect(events.some(e => e.type === 'MAX_TURNS_REACHED')).toBe(true);
  });
});
```

---

## 7. Implementation Checklist

- [x] Create service layer directory structure
- [x] Implement ProviderAIService with multi-provider support (Gemini/Kimi)
- [x] Implement MemerService for image generation (Gemini + NVIDIA)
- [x] Implement AgentRouter with Strategy pattern (7 agents)
- [x] Create EventRepository for database operations
- [x] Add Zod validation schemas
- [x] Implement custom error classes
- [x] Create useRealtimeSubscription hook
- [x] Create useEventLoop hook
- [x] Split ChatFeed into smaller components
- [x] Split MentionInput into smaller components
- [x] Add unit tests for services
- [x] Add integration tests for API routes
- [x] Add error boundary components

---

**These P1 upgrades establish a solid foundation for production. The service layer enables testability, Zod ensures type safety at runtime, and the custom hooks provide reusable data management patterns.**

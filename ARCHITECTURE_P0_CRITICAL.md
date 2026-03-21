# P0 Critical Upgrades - Event Loop Architecture

> **Priority**: CRITICAL - Must implement before any other changes  
> **Status**: Blocking all other features  
> **Est. Effort**: 2-3 days

---

## 1. The Problem: Linear Execution Doesn't Work

The current `processMessage` is linear:
```
User → AI Response → End
```

This fails because:
- Agents can't debate each other (no agent-to-agent communication)
- No conversation depth (single turn only)
- Judges can't synthesize multi-agent discussions
- The "Courtroom" metaphor is broken

---

## 2. The Solution: Event Loop Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         EVENT LOOP SERVICE                               │
│                                                                          │
│   ┌──────────────┐     ┌──────────────┐     ┌──────────────┐            │
│   │   INBOX      │────▶│  PROCESSOR   │────▶│   OUTBOX     │            │
│   │  (Queue)     │     │   (Agent)    │     │  (Results)   │            │
│   └──────────────┘     └──────────────┘     └──────┬───────┘            │
│         ▲                                          │                     │
│         │                                          │                     │
│         └──────────────────────────────────────────┘                     │
│                         (taggedAgents detected?)                         │
│                                                                          │
│   WHILE loop conditions:                                                 │
│   1. Check if current response tags other agents                         │
│   2. Check if max_turns limit reached (default: 10)                      │
│   3. Check for circular references (prevent @A→@B→@A loops)              │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Core Implementation

### 3.1 Event Types

```typescript
// src/types/events.ts

export type EventType = 
  | 'USER_MESSAGE'
  | 'AGENT_RESPONSE'
  | 'AGENT_MENTION'
  | 'CONVERSATION_COMPLETE'
  | 'MAX_TURNS_REACHED'
  | 'CIRCULAR_REFERENCE_DETECTED';

export interface ConversationEvent {
  id: string;
  type: EventType;
  sessionId: string;
  turn: number;
  payload: {
    agentRole: AgentRole;
    content: string;
    taggedAgents: AgentRole[];
    inResponseTo?: string; // Event ID
  };
  metadata: {
    timestamp: Date;
    processingTimeMs: number;
    model: string;
    tokensUsed?: number;
  };
}

export interface EventLoopState {
  sessionId: string;
  currentTurn: number;
  maxTurns: number;
  eventHistory: string[]; // Event IDs
  visitedAgents: Map<AgentRole, number>; // Track agent frequency
  lastThreeAgents: AgentRole[]; // Prevent immediate repetition
  isRunning: boolean;
}
```

### 3.2 Event Loop Service

```typescript
// src/services/event-loop/event-loop.service.ts

import { AIService } from '../ai/ai-service';
import { AgentRouter } from '../chat/agent-router';
import { createClient } from '@/lib/supabase/server';
import { 
  ConversationEvent, 
  EventLoopState, 
  AgentRole,
  EventType 
} from '@/types/events';
import { v4 as uuidv4 } from 'uuid';

const MAX_TURNS_DEFAULT = 10;
const MAX_AGENT_VISITS = 3; // Prevent one agent from dominating

export class EventLoopService {
  private aiService: AIService;
  private agentRouter: AgentRouter;
  private state: EventLoopState;
  private events: ConversationEvent[] = [];
  
  constructor(sessionId: string, maxTurns: number = MAX_TURNS_DEFAULT) {
    this.aiService = new AIService();
    this.agentRouter = new AgentRouter();
    this.state = {
      sessionId,
      currentTurn: 0,
      maxTurns,
      eventHistory: [],
      visitedAgents: new Map(),
      lastThreeAgents: [],
      isRunning: false,
    };
  }
  
  /**
   * Main entry point - starts the event loop
   */
  async start(userMessage: string, initialTaggedAgents: AgentRole[]): Promise<ConversationEvent[]> {
    this.state.isRunning = true;
    
    // 1. Create initial user event
    const userEvent = await this.createEvent('USER_MESSAGE', {
      agentRole: 'User',
      content: userMessage,
      taggedAgents: initialTaggedAgents,
    });
    this.events.push(userEvent);
    
    // 2. Determine first agent to respond
    let currentAgent = initialTaggedAgents[0] || this.agentRouter.route(userMessage).role;
    let currentMessage = userMessage;
    let inResponseTo = userEvent.id;
    
    // 3. EVENT LOOP - The heart of the system
    while (this.shouldContinue()) {
      this.state.currentTurn++;
      
      console.log(`[EventLoop] Turn ${this.state.currentTurn}: ${currentAgent}`);
      
      // Process agent response
      const responseEvent = await this.processAgentTurn(
        currentAgent,
        currentMessage,
        inResponseTo
      );
      
      this.events.push(responseEvent);
      this.state.eventHistory.push(responseEvent.id);
      
      // Persist to Supabase immediately
      await this.persistEvent(responseEvent);
      
      // Check for mentions in response
      const nextAgent = this.determineNextAgent(responseEvent);
      
      if (!nextAgent) {
        console.log('[EventLoop] No more agents tagged, conversation complete');
        break;
      }
      
      // Check for circular references
      if (this.isCircularReference(nextAgent)) {
        console.log(`[EventLoop] Circular reference detected: ${nextAgent}`);
        const circularEvent = await this.createEvent('CIRCULAR_REFERENCE_DETECTED', {
          agentRole: 'System',
          content: `Prevented circular reference to ${nextAgent}`,
          taggedAgents: [],
        });
        this.events.push(circularEvent);
        break;
      }
      
      // Update loop variables for next iteration
      currentAgent = nextAgent;
      currentMessage = responseEvent.payload.content;
      inResponseTo = responseEvent.id;
      
      // Update tracking
      this.trackAgentVisit(currentAgent);
    }
    
    // 4. Create completion event
    const completionEvent = await this.createEvent(
      this.state.currentTurn >= this.state.maxTurns 
        ? 'MAX_TURNS_REACHED' 
        : 'CONVERSATION_COMPLETE',
      {
        agentRole: 'System',
        content: `Conversation ended after ${this.state.currentTurn} turns`,
        taggedAgents: [],
      }
    );
    this.events.push(completionEvent);
    
    this.state.isRunning = false;
    return this.events;
  }
  
  /**
   * Process a single agent turn
   */
  private async processAgentTurn(
    agentRole: AgentRole,
    message: string,
    inResponseTo: string
  ): Promise<ConversationEvent> {
    const startTime = Date.now();
    
    // Get conversation context (last 5 messages for context)
    const context = this.buildContext(agentRole);
    
    // Generate AI response
    const agentConfig = this.agentRouter.getConfig(agentRole);
    const response = await this.aiService.generateResponse(agentConfig, message, context);
    
    // Extract mentions from response
    const taggedAgents = this.agentRouter.extractMentions(response);
    
    const processingTime = Date.now() - startTime;
    
    return this.createEvent('AGENT_RESPONSE', {
      agentRole,
      content: response,
      taggedAgents,
      inResponseTo,
    }, processingTime);
  }
  
  /**
   * Build conversation context for AI
   */
  private buildContext(currentAgent: AgentRole): string {
    // Get last 5 events for context
    const recentEvents = this.events.slice(-5);
    
    return recentEvents.map(event => {
      return `${event.payload.agentRole}: ${event.payload.content.substring(0, 200)}...`;
    }).join('\n');
  }
  
  /**
   * Determine if loop should continue
   */
  private shouldContinue(): boolean {
    return this.state.currentTurn < this.state.maxTurns;
  }
  
  /**
   * Determine next agent from mentions or heuristics
   */
  private determineNextAgent(lastEvent: ConversationEvent): AgentRole | null {
    const { taggedAgents, agentRole } = lastEvent.payload;
    
    // Filter out self-references
    const validMentions = taggedAgents.filter(tag => tag !== agentRole);
    
    if (validMentions.length === 0) {
      return null;
    }
    
    // Priority: First mentioned agent that hasn't exceeded visit limit
    for (const agent of validMentions) {
      const visits = this.state.visitedAgents.get(agent) || 0;
      if (visits < MAX_AGENT_VISITS) {
        return agent;
      }
    }
    
    // All mentioned agents have exceeded limit - pick least visited
    return validMentions.sort((a, b) => {
      return (this.state.visitedAgents.get(a) || 0) - (this.state.visitedAgents.get(b) || 0);
    })[0];
  }
  
  /**
   * Check for circular references (A→B→A pattern)
   */
  private isCircularReference(nextAgent: AgentRole): boolean {
    const lastThree = this.state.lastThreeAgents;
    
    // Simple check: if next agent is same as 2 turns ago (A→B→A)
    if (lastThree.length >= 2 && lastThree[lastThree.length - 2] === nextAgent) {
      return true;
    }
    
    return false;
  }
  
  /**
   * Track agent visit frequency
   */
  private trackAgentVisit(agent: AgentRole): void {
    const current = this.state.visitedAgents.get(agent) || 0;
    this.state.visitedAgents.set(agent, current + 1);
    
    // Update last three
    this.state.lastThreeAgents.push(agent);
    if (this.state.lastThreeAgents.length > 3) {
      this.state.lastThreeAgents.shift();
    }
  }
  
  /**
   * Create event object
   */
  private async createEvent(
    type: EventType,
    payload: ConversationEvent['payload'],
    processingTimeMs: number = 0
  ): Promise<ConversationEvent> {
    return {
      id: uuidv4(),
      type,
      sessionId: this.state.sessionId,
      turn: this.state.currentTurn,
      payload,
      metadata: {
        timestamp: new Date(),
        processingTimeMs,
        model: process.env.OPENAI_MODEL || 'gpt-4',
      },
    };
  }
  
  /**
   * Persist event to Supabase
   */
  private async persistEvent(event: ConversationEvent): Promise<void> {
    const supabase = await createClient();
    
    const { error } = await supabase.from('raw_debates').insert({
      session_id: event.sessionId,
      agent_role: event.payload.agentRole,
      content: event.payload.content,
      tagged_agents: event.payload.taggedAgents,
      turn_number: event.turn,
      event_id: event.id,
      in_response_to: event.payload.inResponseTo,
      metadata: event.metadata,
    });
    
    if (error) {
      console.error('[EventLoop] Failed to persist event:', error);
      // Don't throw - we want to continue even if persistence fails
    }
  }
}
```

### 3.3 Updated Database Schema

```sql
-- Add columns to raw_debates for event tracking
ALTER TABLE raw_debates ADD COLUMN IF NOT EXISTS turn_number INTEGER DEFAULT 1;
ALTER TABLE raw_debates ADD COLUMN IF NOT EXISTS event_id UUID;
ALTER TABLE raw_debates ADD COLUMN IF NOT EXISTS in_response_to UUID;
ALTER TABLE raw_debates ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Create index for turn-based queries
CREATE INDEX IF NOT EXISTS idx_raw_debates_turn ON raw_debates(session_id, turn_number);
CREATE INDEX IF NOT EXISTS idx_raw_debates_event_id ON raw_debates(event_id);

-- Add conversation sessions table for tracking
CREATE TABLE IF NOT EXISTS conversation_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id TEXT UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'max_turns_reached')),
    max_turns INTEGER DEFAULT 10,
    current_turn INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}'
);

-- Enable RLS (restrictive for production)
ALTER TABLE conversation_sessions ENABLE ROW LEVEL SECURITY;

-- Index for session lookups
CREATE INDEX IF NOT EXISTS idx_conversation_sessions_session_id ON conversation_sessions(session_id);
```

---

## 4. API Route Integration

```typescript
// src/app/api/chat/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { ChatMessageSchema } from '@/utils/validators/chat-schema';
import { EventLoopService } from '@/services/event-loop/event-loop.service';
import { AppError } from '@/utils/errors/AppError';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = ChatMessageSchema.safeParse(body);
    
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    
    const { message, sessionId, maxTurns = 10 } = parsed.data;
    
    // Initialize Event Loop
    const eventLoop = new EventLoopService(sessionId, maxTurns);
    
    // Start the conversation (this runs the while loop)
    const events = await eventLoop.start(message, parsed.data.taggedAgents);
    
    // Return all events that were generated
    return NextResponse.json({
      success: true,
      data: {
        events,
        summary: {
          totalTurns: events.filter(e => e.type === 'AGENT_RESPONSE').length,
          agentsInvolved: [...new Set(events.map(e => e.payload.agentRole))],
          completed: events.some(e => e.type === 'CONVERSATION_COMPLETE'),
        },
      },
    });
    
  } catch (error) {
    console.error('[API] Event loop error:', error);
    
    if (error instanceof AppError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
```

---

## 5. Frontend Updates for Real-time Multi-Agent

```typescript
// src/hooks/useEventLoop.ts

import { useState, useCallback } from 'react';
import { useRealtimeSubscription } from './useRealtimeSubscription';
import { ConversationEvent } from '@/types/events';

export function useEventLoop(sessionId: string) {
  const { data: events, loading } = useRealtimeSubscription<ConversationEvent>(
    'raw_debates',
    { column: 'session_id', value: sessionId }
  );
  
  const [isProcessing, setIsProcessing] = useState(false);
  
  const startConversation = useCallback(async (
    message: string,
    taggedAgents: string[] = [],
    maxTurns: number = 10
  ) => {
    setIsProcessing(true);
    
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          sessionId,
          taggedAgents,
          maxTurns,
        }),
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error);
      }
      
      return result.data;
    } finally {
      setIsProcessing(false);
    }
  }, [sessionId]);
  
  // Group events by turn for display
  const groupedEvents = events.reduce((acc, event) => {
    const turn = event.turn || 0;
    if (!acc[turn]) acc[turn] = [];
    acc[turn].push(event);
    return acc;
  }, {} as Record<number, ConversationEvent[]>);
  
  return {
    events,
    groupedEvents,
    loading,
    isProcessing,
    startConversation,
  };
}
```

---

## 6. Visual Flow of Event Loop

```
User: "@Explainer What is ADHD? Also @Skeptic challenge this."

Turn 1 (User):         User message saved
                        ↓
Turn 2 (Explainer):    Explainer responds, mentions @Skeptic
                        ↓
Turn 3 (Skeptic):      Skeptic challenges, mentions @Judge to decide
                        ↓
Turn 4 (Judge):        Judge synthesizes, no mentions
                        ↓
                  [NO MENTIONS DETECTED]
                        ↓
               Conversation Complete

Each turn is immediately saved to Supabase via WebSocket,
so the user sees agents responding in real-time, one after another.
```

---

## 7. Safety Mechanisms

| Mechanism | Purpose | Implementation |
|-----------|---------|----------------|
| **max_turns** | Prevent infinite loops | Default 10, configurable per request |
| **MAX_AGENT_VISITS** | Prevent agent dominance | Max 3 visits per agent per conversation |
| **Circular Reference Detection** | Prevent A→B→A loops | Track last 3 agents, block immediate return |
| **Context Window** | Prevent token overflow | Send only last 5 messages to AI |
| **Immediate Persistence** | Prevent data loss | Save to Supabase after each turn |

---

## 8. Testing the Event Loop

```typescript
// src/services/event-loop/__tests__/event-loop.test.ts

describe('EventLoopService', () => {
  it('should process multi-agent conversation', async () => {
    const service = new EventLoopService('test-session', 5);
    
    const events = await service.start(
      '@Explainer What is ADHD? @Skeptic challenge this.',
      ['Explainer', 'Skeptic']
    );
    
    // Should have: User message + at least 2 agent responses
    expect(events.length).toBeGreaterThanOrEqual(3);
    
    // Should track turns correctly
    const agentEvents = events.filter(e => e.type === 'AGENT_RESPONSE');
    expect(agentEvents[0].turn).toBe(1);
    expect(agentEvents[1]?.turn).toBe(2);
  });
  
  it('should respect max_turns limit', async () => {
    // Mock AI to always mention another agent
    const service = new EventLoopService('test-session', 3);
    
    const events = await service.start('Test message', ['Explainer']);
    
    // Should have max_turns event
    expect(events.some(e => e.type === 'MAX_TURNS_REACHED')).toBe(true);
  });
  
  it('should detect circular references', async () => {
    const service = new EventLoopService('test-session', 10);
    
    // Mock: Explainer mentions Skeptic, Skeptic mentions Explainer
    const events = await service.start('@Explainer test', ['Explainer']);
    
    // Should detect and break the loop
    expect(events.some(e => e.type === 'CIRCULAR_REFERENCE_DETECTED')).toBe(true);
  });
});
```

---

## 9. Migration Steps

```bash
# 1. Update database schema
supabase migration new add_event_loop_columns
# Apply the SQL from section 3.3

# 2. Install uuid package
npm install uuid
npm install -D @types/uuid

# 3. Create directory structure
mkdir -p src/services/event-loop src/types

# 4. Implement EventLoopService
# Copy code from section 3.2

# 5. Update API route
# Replace linear processMessage with EventLoopService

# 6. Update frontend to show streaming multi-agent responses
# Use groupedEvents from useEventLoop hook

# 7. Test with:
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "@Explainer What is ADHD? @Skeptic challenge this.",
    "sessionId": "test-123",
    "maxTurns": 5
  }'
```

---

**This is P0 because without the Event Loop, the ADHD Learning Arena cannot function as a multi-agent courtroom. The current linear implementation only supports single-turn Q&A, which defeats the purpose of the product.**

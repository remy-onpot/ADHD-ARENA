# P2 Enhancements - State Management & Production Features

> **Priority**: ENHANCEMENT - Implement after P0 and P1  
> **Status**: Nice-to-have for production polish  
> **Est. Effort**: 4-5 days

---

## 1. State Management with Zustand

### 1.1 Store Architecture

```
src/
├── stores/
│   ├── root-store.ts           # Store composition
│   ├── slices/
│   │   ├── chat-slice.ts       # Chat/conversation state
│   │   ├── ui-slice.ts         # UI state (modals, toasts)
│   │   ├── user-slice.ts       # User preferences
│   │   └── knowledge-slice.ts  # Knowledge node state
│   └── middleware/
│       ├── persist.ts          # LocalStorage persistence
│       └── logger.ts           # DevTools logging
```

### 1.2 Chat Store Implementation

```typescript
// src/stores/slices/chat-slice.ts

import { StateCreator } from 'zustand';
import { ConversationEvent, AgentRole } from '@/types/events';

export interface ChatSlice {
  // State
  activeSessionId: string | null;
  events: Map<string, ConversationEvent[]>;
  pendingMessages: Map<string, string>;
  isProcessing: boolean;
  currentTurn: number;
  maxTurns: number;
  
  // Actions
  setActiveSession: (id: string) => void;
  addEvent: (sessionId: string, event: ConversationEvent) => void;
  setEvents: (sessionId: string, events: ConversationEvent[]) => void;
  setPendingMessage: (sessionId: string, message: string) => void;
  clearPendingMessage: (sessionId: string) => void;
  setProcessing: (isProcessing: boolean) => void;
  setTurnInfo: (current: number, max: number) => void;
  clearSession: (sessionId: string) => void;
  
  // Selectors
  getSessionEvents: (sessionId: string) => ConversationEvent[];
  getCurrentSessionEvents: () => ConversationEvent[];
  getAgentStats: (sessionId: string) => Map<AgentRole, number>;
}

export const createChatSlice: StateCreator<ChatSlice> = (set, get) => ({
  // Initial state
  activeSessionId: null,
  events: new Map(),
  pendingMessages: new Map(),
  isProcessing: false,
  currentTurn: 0,
  maxTurns: 10,
  
  // Actions
  setActiveSession: (id) => set({ activeSessionId: id }),
  
  addEvent: (sessionId, event) => set((state) => {
    const sessionEvents = state.events.get(sessionId) || [];
    const newEvents = new Map(state.events);
    newEvents.set(sessionId, [...sessionEvents, event]);
    return { events: newEvents };
  }),
  
  setEvents: (sessionId, events) => set((state) => {
    const newEvents = new Map(state.events);
    newEvents.set(sessionId, events);
    return { events: newEvents };
  }),
  
  setPendingMessage: (sessionId, message) => set((state) => {
    const newPending = new Map(state.pendingMessages);
    newPending.set(sessionId, message);
    return { pendingMessages: newPending };
  }),
  
  clearPendingMessage: (sessionId) => set((state) => {
    const newPending = new Map(state.pendingMessages);
    newPending.delete(sessionId);
    return { pendingMessages: newPending };
  }),
  
  setProcessing: (isProcessing) => set({ isProcessing }),
  
  setTurnInfo: (current, max) => set({ 
    currentTurn: current, 
    maxTurns: max 
  }),
  
  clearSession: (sessionId) => set((state) => {
    const newEvents = new Map(state.events);
    newEvents.delete(sessionId);
    const newPending = new Map(state.pendingMessages);
    newPending.delete(sessionId);
    return { events: newEvents, pendingMessages: newPending };
  }),
  
  // Selectors
  getSessionEvents: (sessionId) => {
    return get().events.get(sessionId) || [];
  },
  
  getCurrentSessionEvents: () => {
    const { activeSessionId, events } = get();
    return activeSessionId ? events.get(activeSessionId) || [] : [];
  },
  
  getAgentStats: (sessionId) => {
    const events = get().events.get(sessionId) || [];
    const stats = new Map<AgentRole, number>();
    
    events.forEach(event => {
      if (event.payload.agentRole !== 'User') {
        const count = stats.get(event.payload.agentRole) || 0;
        stats.set(event.payload.agentRole, count + 1);
      }
    });
    
    return stats;
  },
});
```

### 1.3 Root Store with Middleware

```typescript
// src/stores/root-store.ts

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { createChatSlice, ChatSlice } from './slices/chat-slice';
import { createUISlice, UISlice } from './slices/ui-slice';
import { createUserSlice, UserSlice } from './slices/user-slice';

export type RootStore = ChatSlice & UISlice & UserSlice;

export const useStore = create<RootStore>()(
  devtools(
    persist(
      (...args) => ({
        ...createChatSlice(...args),
        ...createUISlice(...args),
        ...createUserSlice(...args),
      }),
      {
        name: 'adhd-learning-arena',
        partialize: (state) => ({
          // Only persist user preferences, not transient state
          activeSessionId: state.activeSessionId,
          // Don't persist events - fetch from server
        }),
      }
    ),
    { name: 'ADHD Learning Arena' }
  )
);

// Selector hooks for better performance
export const useChatStore = () => useStore((state) => ({
  activeSessionId: state.activeSessionId,
  isProcessing: state.isProcessing,
  currentTurn: state.currentTurn,
  maxTurns: state.maxTurns,
  setActiveSession: state.setActiveSession,
  setProcessing: state.setProcessing,
  setTurnInfo: state.setTurnInfo,
  addEvent: state.addEvent,
  getCurrentSessionEvents: state.getCurrentSessionEvents,
}));
```

---

## 2. Rate Limiting & Security

### 2.1 Upstash Rate Limiter

```typescript
// src/lib/rate-limit.ts

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

// Different limits for different endpoints
export const rateLimits = {
  // Strict: 5 requests per minute for AI chat (expensive)
  chat: new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(5, '1 m'),
    analytics: true,
  }),
  
  // Moderate: 100 requests per minute for reads
  read: new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(100, '1 m'),
    analytics: true,
  }),
  
  // Lenient: 1000 requests per 10 minutes for general
  general: new Ratelimit({
    redis: Redis.fromEnv(),
    limiter: Ratelimit.slidingWindow(1000, '10 m'),
    analytics: true,
  }),
};

export async function rateLimit(
  identifier: string,
  type: keyof typeof rateLimits = 'general'
) {
  return rateLimits[type].limit(identifier);
}
```

### 2.2 API Route Protection

```typescript
// src/lib/middleware/with-rate-limit.ts

import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '@/lib/rate-limit';

export function withRateLimit(
  handler: (req: NextRequest) => Promise<Response>,
  options: { type: 'chat' | 'read' | 'general'; identifier?: (req: NextRequest) => string }
) {
  return async (request: NextRequest) => {
    // Get identifier (IP or user ID)
    const identifier = options.identifier 
      ? options.identifier(request)
      : request.ip ?? 'anonymous';
    
    const { success, limit, remaining, reset } = await rateLimit(identifier, options.type);
    
    if (!success) {
      return NextResponse.json(
        { error: 'Rate limit exceeded', retryAfter: reset },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': reset.toString(),
          },
        }
      );
    }
    
    const response = await handler(request);
    
    // Add rate limit headers to successful responses
    response.headers.set('X-RateLimit-Limit', limit.toString());
    response.headers.set('X-RateLimit-Remaining', remaining.toString());
    
    return response;
  };
}
```

---

## 3. Error Boundaries & Fallbacks

### 3.1 Error Boundary Components

```typescript
// src/components/error/ErrorBoundary.tsx

'use client';

import { Component, ReactNode, ErrorInfo } from 'react';
import { Button } from '@/components/ui/Button';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, info: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };
  
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }
  
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
    this.props.onError?.(error, info);
    
    // Send to error tracking service
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      // Sentry.captureException(error);
    }
  }
  
  handleReset = () => {
    this.setState({ hasError: false, error: undefined });
  };
  
  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-6 rounded-xl bg-rose-500/10 border border-rose-500/30">
          <div className="flex items-center gap-3 mb-4">
            <AlertTriangle className="w-6 h-6 text-rose-400" />
            <h3 className="text-rose-400 font-semibold">
              Something went wrong
            </h3>
          </div>
          
          <p className="text-slate-400 text-sm mb-4">
            {this.state.error?.message || 'An unexpected error occurred'}
          </p>
          
          <div className="flex gap-3">
            <Button onClick={this.handleReset} variant="primary">
              Try Again
            </Button>
            <Button onClick={() => window.location.reload()} variant="secondary">
              Reload Page
            </Button>
          </div>
          
          {process.env.NODE_ENV === 'development' && (
            <pre className="mt-4 p-4 bg-slate-900 rounded-lg text-xs text-slate-400 overflow-auto">
              {this.state.error?.stack}
            </pre>
          )}
        </div>
      );
    }
    
    return this.props.children;
  }
}
```

### 3.2 Section-Specific Boundaries

```typescript
// src/components/error/ChatErrorBoundary.tsx

'use client';

import { ErrorBoundary } from './ErrorBoundary';
import { MessageSquare } from 'lucide-react';

interface ChatErrorBoundaryProps {
  children: React.ReactNode;
}

export function ChatErrorBoundary({ children }: ChatErrorBoundaryProps) {
  return (
    <ErrorBoundary
      fallback={
        <div className="flex flex-col items-center justify-center h-full p-8 text-center">
          <MessageSquare className="w-12 h-12 text-rose-400 mb-4" />
          <h3 className="text-slate-200 font-semibold mb-2">
            Chat temporarily unavailable
          </h3>
          <p className="text-slate-400 text-sm mb-4">
            We couldn't load the conversation. Please try again.
          </p>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}
```

---

## 4. UI Components Library

### 4.1 Button Component

```typescript
// src/components/ui/Button.tsx

import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/utils/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed',
  {
    variants: {
      variant: {
        primary: 'bg-indigo-600 text-white hover:bg-indigo-500 active:bg-indigo-700',
        secondary: 'bg-slate-700 text-slate-200 hover:bg-slate-600 active:bg-slate-800',
        ghost: 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50',
        danger: 'bg-rose-600 text-white hover:bg-rose-500 active:bg-rose-700',
      },
      size: {
        sm: 'px-3 py-1.5 text-sm',
        md: 'px-4 py-2 text-sm',
        lg: 'px-6 py-3 text-base',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, isLoading, children, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        disabled={isLoading || props.disabled}
        {...props}
      >
        {isLoading && (
          <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
```

### 4.2 Input Component

```typescript
// src/components/ui/Input.tsx

import { forwardRef, InputHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, label, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-medium text-slate-300 mb-1">
            {label}
          </label>
        )}
        <input
          className={cn(
            'w-full px-4 py-2 bg-slate-800 border rounded-lg text-slate-200',
            'placeholder-slate-500',
            'focus:outline-none focus:ring-2 focus:ring-indigo-500/50',
            'transition-all duration-200',
            error 
              ? 'border-rose-500 focus:border-rose-500' 
              : 'border-slate-700 focus:border-indigo-500',
            className
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p className="mt-1 text-sm text-rose-400">{error}</p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';
```

---

## 5. Analytics & Monitoring

### 5.1 Usage Analytics

```typescript
// src/lib/analytics.ts

interface AnalyticsEvent {
  event: string;
  properties?: Record<string, any>;
  timestamp: Date;
}

class Analytics {
  private queue: AnalyticsEvent[] = [];
  private flushInterval: NodeJS.Timeout | null = null;
  
  constructor() {
    if (typeof window !== 'undefined') {
      this.flushInterval = setInterval(() => this.flush(), 5000);
    }
  }
  
  track(event: string, properties?: Record<string, any>) {
    this.queue.push({
      event,
      properties,
      timestamp: new Date(),
    });
    
    // Flush immediately for important events
    if (event === 'conversation_completed' || event === 'error') {
      this.flush();
    }
  }
  
  private async flush() {
    if (this.queue.length === 0) return;
    
    const events = [...this.queue];
    this.queue = [];
    
    // Send to analytics endpoint
    try {
      await fetch('/api/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events }),
        keepalive: true,
      });
    } catch (error) {
      // Put events back in queue
      this.queue.unshift(...events);
    }
  }
  
  destroy() {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
    }
    this.flush();
  }
}

export const analytics = new Analytics();

// Usage
analytics.track('conversation_started', {
  sessionId,
  initialAgents: taggedAgents,
});

analytics.track('agent_response', {
  agent: agentRole,
  turn,
  latencyMs,
  tokensUsed,
});
```

---

## 6. Performance Optimizations

### 6.1 React.memo for Message Components

```typescript
// src/components/courtroom/ChatFeed/ChatMessage.tsx

import { memo, useMemo } from 'react';
import { ConversationEvent } from '@/types/events';

interface ChatMessageProps {
  event: ConversationEvent;
}

export const ChatMessage = memo(function ChatMessage({ event }: ChatMessageProps) {
  // Memoize expensive computations
  const formattedContent = useMemo(() => {
    return formatMarkdown(event.payload.content);
  }, [event.payload.content]);
  
  const agentConfig = useMemo(() => {
    return getAgentConfig(event.payload.agentRole);
  }, [event.payload.agentRole]);
  
  return (
    // ... render
  );
}, (prevProps, nextProps) => {
  // Custom comparison - only re-render if content changes
  return prevProps.event.id === nextProps.event.id &&
         prevProps.event.payload.content === nextProps.event.payload.content;
});
```

### 6.2 Virtual Scrolling for Large Conversations

```typescript
// src/components/courtroom/ChatFeed/VirtualChatList.tsx

import { useRef, useCallback } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChatMessage } from './ChatMessage';

interface VirtualChatListProps {
  events: ConversationEvent[];
}

export function VirtualChatList({ events }: VirtualChatListProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  
  const virtualizer = useVirtualizer({
    count: events.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 100, // Estimate row height
    overscan: 5, // Render 5 extra items for smooth scrolling
  });
  
  const virtualItems = virtualizer.getVirtualItems();
  
  return (
    <div ref={parentRef} className="h-full overflow-auto">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualItems.map((virtualItem) => (
          <div
            key={virtualItem.key}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: `${virtualItem.size}px`,
              transform: `translateY(${virtualItem.start}px)`,
            }}
          >
            <ChatMessage event={events[virtualItem.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## 7. Progressive Web App Features

### 7.1 Service Worker

```typescript
// public/sw.js

const CACHE_NAME = 'adhd-arena-v1';
const STATIC_ASSETS = [
  '/',
  '/arena',
  '/manifest.json',
  '/icon.svg',
];

// Install - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Fetch - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  // Don't cache API calls
  if (event.request.url.includes('/api/')) {
    return;
  }
  
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
```

### 7.2 Offline Detection

```typescript
// src/hooks/useOnlineStatus.ts

import { useState, useEffect } from 'react';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true);
  
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  
  return isOnline;
}

// Usage in component
function NetworkStatus() {
  const isOnline = useOnlineStatus();
  
  if (!isOnline) {
    return (
      <div className="fixed top-0 left-0 right-0 bg-amber-500 text-white text-center py-2">
        You are offline. Changes will sync when you reconnect.
      </div>
    );
  }
  
  return null;
}
```

---

## 8. Implementation Checklist

- [ ] Install Zustand and set up store structure
- [ ] Implement chat slice with actions and selectors
- [ ] Add persist middleware for user preferences
- [ ] Set up Upstash Redis for rate limiting
- [ ] Implement rate limiting middleware
- [ ] Create ErrorBoundary components
- [ ] Build UI component library (Button, Input, Card)
- [ ] Add analytics tracking
- [ ] Implement virtual scrolling for chat
- [ ] Add service worker for PWA features
- [ ] Add offline detection
- [ ] Configure Sentry for error tracking

---

**These P2 enhancements polish the application for production use. Zustand provides predictable state management, rate limiting prevents abuse, error boundaries improve resilience, and PWA features enable offline usage.**

'use client';

import React, { useRef, useEffect, useState, useMemo } from 'react';
import { getBrowserClient } from '@/utils/supabase/client';
import type { AgentRole } from '@/types/agent';
import { User, Sparkles, Bot } from 'lucide-react';

// ============================================
// Types
// ============================================

interface ChatMessage {
  id: string;
  created_at: string;
  session_id: string;
  agent_role: AgentRole;
  content: string[];
  tagged_agents: string[];
  turn_number?: number;
  metadata?: Record<string, unknown>;
}

interface ChatFeedProps {
  sessionId?: string;
  className?: string;
  isProcessing?: boolean;
}

interface MessageGroup {
  agent: AgentRole;
  messages: ChatMessage[];
}

// ============================================
// Minimal Agent Config
// ============================================

const AGENT_CONFIG: Record<string, { 
  label: string; 
  initials: string;
}> = {
  Explainer: {
    label: 'Explainer',
    initials: 'EX',
  },
  Skeptic: {
    label: 'Skeptic',
    initials: 'SK',
  },
  Chaos: {
    label: 'Chaos',
    initials: 'CH',
  },
  RealWorld: {
    label: 'RealWorld',
    initials: 'RW',
  },
  Judge: {
    label: 'Judge',
    initials: 'JG',
  },
  Sarcastic: {
    label: 'Sarcastic',
    initials: 'SC',
  },
  Memer: {
    label: 'Memer',
    initials: 'MM',
  },
  User: {
    label: 'You',
    initials: 'ME',
  },
  System: {
    label: 'System',
    initials: 'SY',
  },
};

// ============================================
// Format Content
// ============================================

const formatContent = (content: string): React.ReactNode => {
  // Handle markdown images
  if (content.startsWith('![') && content.includes('](')) {
    const match = content.match(/!\[(.*?)\]\((.*?)\)/);
    if (match) {
      return (
        <img 
          src={match[2]} 
          alt={match[1]} 
          className="max-w-full rounded-xl max-h-64 object-contain"
        />
      );
    }
  }
  
  // Process inline markdown
  const processed = content
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-zinc-100 font-medium">$1</strong>');
  
  return (
    <span 
      className="text-zinc-300 leading-relaxed"
      dangerouslySetInnerHTML={{ __html: processed }}
    />
  );
};

// ============================================
// Chat Bubble Component
// ============================================

interface ChatBubbleProps {
  content: string;
  isUser: boolean;
  delay?: number;
  isFirst: boolean;
}

const ChatBubble: React.FC<ChatBubbleProps> = ({ content, isUser, delay = 0, isFirst }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div
      className={`
        rounded-2xl px-4 py-2.5 max-w-[85%]
        ${isUser 
          ? 'bg-zinc-800 text-zinc-100 ml-auto' 
          : 'bg-zinc-900 text-zinc-300'
        }
        ${isFirst ? '' : 'mt-1'}
        transform transition-all duration-300 ease-out
        ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}
      `}
    >
      <div className="text-[15px]">
        {formatContent(content)}
      </div>
    </div>
  );
};

// ============================================
// Message Group Component
// ============================================

interface MessageGroupProps {
  group: MessageGroup;
  groupIndex: number;
}

const MessageGroupComponent: React.FC<MessageGroupProps> = ({ group, groupIndex }) => {
  const config = AGENT_CONFIG[group.agent] || AGENT_CONFIG.Explainer;
  const isUser = group.agent === 'User';

  // Flatten all content arrays
  const allBubbles = useMemo(() => {
    const bubbles: { content: string; messageId: string; bubbleIndex: number }[] = [];
    let bubbleIndex = 0;
    
    group.messages.forEach((message) => {
      message.content.forEach((content) => {
        bubbles.push({ content, messageId: message.id, bubbleIndex });
        bubbleIndex++;
      });
    });
    
    return bubbles;
  }, [group.messages]);

  if (isUser) {
    // User messages - simple right-aligned bubbles
    return (
      <div className="flex flex-col items-end space-y-1 animate-fade-in">
        {allBubbles.map((bubble, index) => (
          <ChatBubble
            key={`${bubble.messageId}-${bubble.bubbleIndex}`}
            content={bubble.content}
            isUser={true}
            delay={index * 100}
            isFirst={index === 0}
          />
        ))}
      </div>
    );
  }

  // AI messages - with avatar
  return (
    <div className="flex gap-3 animate-fade-in">
      {/* Avatar */}
      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mt-0.5">
        <span className="text-[10px] font-medium text-zinc-500">
          {config.initials}
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 flex flex-col">
        {/* Agent Name */}
        <span className="text-xs text-zinc-600 mb-1.5 ml-1">
          {config.label}
        </span>

        {/* Bubbles */}
        <div className="space-y-1">
          {allBubbles.map((bubble, index) => (
            <ChatBubble
              key={`${bubble.messageId}-${bubble.bubbleIndex}`}
              content={bubble.content}
              isUser={false}
              delay={index * 100}
              isFirst={index === 0}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================
// ChatFeed Component
// ============================================

export default function ChatFeed({ sessionId = 'default-session', className = '', isProcessing = false }: ChatFeedProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Debug: Log mount
  useEffect(() => {
    console.log('[ChatFeed] Mounted with sessionId:', sessionId);
  }, [sessionId]);

  // Fetch initial messages
  useEffect(() => {
    const fetchMessages = async () => {
      try {
        setIsLoading(true);
        console.log('[ChatFeed] Fetching messages for session:', sessionId);
        const response = await fetch(`/api/chat?sessionId=${encodeURIComponent(sessionId)}&limit=100`);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch messages: ${response.status}`);
        }

        const result = await response.json();
        console.log('[ChatFeed] API response:', result);
        
        if (result.success) {
          const normalizedMessages = result.data.map((msg: ChatMessage | (Omit<ChatMessage, 'content'> & { content: string })) => ({
            ...msg,
            content: Array.isArray(msg.content) ? msg.content : [msg.content],
          }));
          console.log('[ChatFeed] Setting messages:', normalizedMessages.length);
          setMessages(normalizedMessages);
        } else {
          throw new Error(result.error || 'Failed to fetch messages');
        }
      } catch (err) {
        console.error('[ChatFeed] Error fetching messages:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setIsLoading(false);
      }
    };

    if (sessionId) {
      fetchMessages();
    }
  }, [sessionId]);

  // Subscribe to real-time updates
  useEffect(() => {
    const supabase = getBrowserClient();

    const subscription = supabase
      .channel(`raw_debates:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'raw_debates',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          const row = payload.new as any;
          
          // Parse content from JSON string to array
          let parsedContent: string[];
          try {
            const parsed = JSON.parse(row.content);
            parsedContent = Array.isArray(parsed) ? parsed : [row.content];
          } catch {
            parsedContent = [row.content];
          }
          
          const newMessage: ChatMessage = {
            id: row.event_id || row.id,
            created_at: row.created_at,
            session_id: row.session_id,
            agent_role: row.agent_role,
            content: parsedContent,
            tagged_agents: row.tagged_agents || [],
            turn_number: row.turn_number || 0,
            metadata: row.metadata,
          };
          
          setMessages((prev) => {
            if (prev.some((msg) => msg.id === newMessage.id)) {
              return prev;
            }
            return [...prev, newMessage];
          });
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [sessionId]);

  // Auto-scroll to bottom
  useEffect(() => {
    console.log('[ChatFeed] Messages updated:', messages.length);
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Group messages by agent
  const messageGroups = useMemo((): MessageGroup[] => {
    const sorted = [...messages].sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    const groups: MessageGroup[] = [];
    let currentGroup: MessageGroup | null = null;

    sorted.forEach((message) => {
      if (!currentGroup || currentGroup.agent !== message.agent_role) {
        currentGroup = { agent: message.agent_role, messages: [message] };
        groups.push(currentGroup);
      } else {
        currentGroup.messages.push(message);
      }
    });

    return groups;
  }, [messages]);

  // Loading state
  if (isLoading) {
    return (
      <div className={`flex items-center justify-center h-full ${className}`}>
        <div className="flex items-center gap-3 text-zinc-600">
          <Sparkles className="w-5 h-5 animate-pulse" />
          <span className="text-sm">Loading...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={`flex items-center justify-center h-full ${className}`}>
        <div className="text-center">
          <p className="text-red-400 mb-2 text-sm">Failed to load messages</p>
          <p className="text-zinc-600 text-xs">{error}</p>
        </div>
      </div>
    );
  }

  console.log('[ChatFeed] Rendering with messages:', messages.length, 'groups:', messageGroups.length);
  
  return (
    <div className={`flex flex-col h-full ${className}`}>
      {/* Messages Container */}
      <div 
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 py-6 space-y-6"
      >
        {messageGroups.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-zinc-600">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 flex items-center justify-center mb-4 border border-zinc-800">
              <Bot className="w-6 h-6 text-zinc-700" />
            </div>
            <p className="text-center text-sm">
              Start a conversation
            </p>
            <p className="text-xs mt-2 text-zinc-700">
              Use @ to mention agents
            </p>
          </div>
        ) : (
          messageGroups.map((group, groupIndex) => (
            <MessageGroupComponent 
              key={`${group.agent}-${groupIndex}`} 
              group={group} 
              groupIndex={groupIndex}
            />
          ))
        )}
        
        {/* Typing Indicator */}
        {isProcessing && (
          <div className="flex items-center gap-3 animate-fade-in">
            <div className="w-7 h-7 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-zinc-600 animate-pulse" />
            </div>
            <div className="bg-zinc-900 rounded-2xl px-4 py-3">
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-600 animate-bounce" />
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-600 animate-bounce delay-75" />
                <div className="w-1.5 h-1.5 rounded-full bg-zinc-600 animate-bounce delay-150" />
              </div>
            </div>
          </div>
        )}
        
        {/* Scroll anchor */}
        <div ref={messagesEndRef} className="h-4" />
      </div>
    </div>
  );
}

'use client';

import { useState, useCallback } from 'react';
import { ConversationEvent, ConversationSummary, AgentRole } from '@/types/events';

interface UseEventLoopOptions {
  maxTurns?: number;
}

interface UseEventLoopReturn {
  startConversation: (message: string, taggedAgents?: AgentRole[]) => Promise<void>;
  isProcessing: boolean;
  progress: { current: number; total: number };
  lastSummary: ConversationSummary | null;
  error: string | null;
  clearError: () => void;
}

/**
 * Hook for managing multi-agent conversations via the Event Loop
 */
export function useEventLoop(
  sessionId: string, 
  options: UseEventLoopOptions = {}
): UseEventLoopReturn {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: options.maxTurns || 10 });
  const [lastSummary, setLastSummary] = useState<ConversationSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const clearError = useCallback(() => setError(null), []);
  
  const startConversation = useCallback(async (
    message: string,
    taggedAgents: AgentRole[] = []
  ): Promise<void> => {
    setIsProcessing(true);
    setError(null);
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
      
      if (result.data?.summary) {
        setLastSummary(result.data.summary);
        setProgress({ 
          current: result.data.summary.totalTurns, 
          total: options.maxTurns || 10 
        });
      }
      
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start conversation';
      setError(message);
      console.error('[useEventLoop] Error:', err);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, [sessionId, options.maxTurns]);
  
  return {
    startConversation,
    isProcessing,
    progress,
    lastSummary,
    error,
    clearError,
  };
}

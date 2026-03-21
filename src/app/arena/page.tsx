'use client';

import React, { useId, useState, useCallback } from 'react';
import ChatFeed from '@/components/Courtroom/ChatFeed';
import MentionInput from '@/components/Courtroom/MentionInput';
import NotesView from '@/components/Tutor/NotesView';
import { useEventLoop } from '@/hooks/useEventLoop';
import type { AgentRole } from '@/types/events';
import { 
  Brain, 
  BookOpen, 
  X
} from 'lucide-react';

export default function ArenaPage() {
  const sessionId = `session-${useId().replace(/:/g, '')}`;
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  
  // Event Loop hook for multi-agent conversations
  const { 
    startConversation, 
    isProcessing, 
    progress,
    error,
    clearError 
  } = useEventLoop(sessionId, { maxTurns: 10 });

  // Handle sending messages - triggers the Event Loop
  const handleSendMessage = useCallback(async (message: string) => {
    clearError();
    
    try {
      // Extract mentions from the message
      const mentionPattern = /@(Explainer|Skeptic|Chaos|RealWorld|Judge)/gi;
      const matches: string[] = [];
      let matchResult;
      while ((matchResult = mentionPattern.exec(message)) !== null) {
        matches.push(matchResult[1]);
      }
      const taggedAgents = Array.from(new Set(matches)) as AgentRole[];
      
      console.log('[Arena] Starting conversation with agents:', taggedAgents);
      
      // Start the Event Loop - this runs the multi-agent conversation
      await startConversation(message, taggedAgents);
      
    } catch (err) {
      console.error('[Arena] Failed to send message:', err);
    }
  }, [startConversation, clearError]);

  return (
    <div className="min-h-screen bg-black text-zinc-300 flex flex-col">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-black/80 backdrop-blur-xl border-b border-zinc-800/50">
        <div className="max-w-3xl mx-auto flex items-center justify-between h-14 px-4">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-zinc-900 flex items-center justify-center border border-zinc-800">
              <Brain className="w-4 h-4 text-zinc-400" />
            </div>
            <span className="font-medium text-zinc-100">Arena</span>
          </div>

          {/* Notes Toggle Button */}
          <button
            onClick={() => setIsNotesOpen(true)}
            className="p-2 rounded-xl text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 transition-all"
            title="Open Notes"
          >
            <BookOpen className="w-5 h-5" />
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="bg-red-500/10 border-b border-red-500/20 px-4 py-2">
            <div className="max-w-3xl mx-auto flex items-center justify-between">
              <p className="text-sm text-red-400">{error}</p>
              <button 
                onClick={clearError}
                className="p-1 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 pt-14 flex flex-col max-w-3xl mx-auto w-full">
        {/* Chat Feed */}
        <div className="flex-1 overflow-hidden">
          <ChatFeed 
            sessionId={sessionId} 
            className="h-full" 
            isProcessing={isProcessing}
          />
        </div>
        
        {/* Input Area */}
        <div className="p-4 bg-black">
          <MentionInput
            onSendMessage={handleSendMessage}
            isLoading={isProcessing}
            sessionId={sessionId}
            placeholder="Message..."
          />
          
          {/* Processing Indicator */}
          {isProcessing && (
            <div className="mt-3 flex items-center justify-center gap-2 text-xs text-zinc-600">
              <div className="flex items-center gap-1">
                <div className="w-1 h-1 rounded-full bg-zinc-600 animate-pulse" />
                <div className="w-1 h-1 rounded-full bg-zinc-600 animate-pulse delay-75" />
                <div className="w-1 h-1 rounded-full bg-zinc-600 animate-pulse delay-150" />
              </div>
              <span>Thinking ({progress.current}/{progress.total})</span>
            </div>
          )}
        </div>
      </main>

      {/* Notes Sliding Drawer Overlay */}
      {isNotesOpen && (
        <div 
          className="fixed inset-0 z-50"
          onClick={() => setIsNotesOpen(false)}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" />
          
          {/* Drawer Panel */}
          <div 
            className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-zinc-950 border-l border-zinc-800 shadow-2xl animate-in slide-in-from-right duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
              <h3 className="font-medium text-zinc-100">Notes</h3>
              <button
                onClick={() => setIsNotesOpen(false)}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="h-[calc(100vh-60px)] overflow-hidden">
              <NotesView courseId="adhd-basics" className="h-full" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

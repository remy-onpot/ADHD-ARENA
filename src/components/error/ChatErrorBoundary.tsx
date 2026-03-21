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
            We couldn&apos;t load the conversation. Please try again.
          </p>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
}

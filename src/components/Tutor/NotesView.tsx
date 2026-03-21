'use client';

import React, { useEffect, useState } from 'react';
import { getBrowserClient } from '@/utils/supabase/client';
import { 
  Sparkles, 
  AlertCircle, 
  CheckCircle2, 
  AlertTriangle,
  RefreshCw,
  Search,
  Plus,
  X
} from 'lucide-react';

// ============================================
// Types
// ============================================

interface KnowledgeNode {
  id: string;
  created_at: string;
  updated_at: string;
  course_id: string;
  topic: string;
  content: string;
  confidence_score: 'red' | 'yellow' | 'green';
}

interface NotesViewProps {
  courseId?: string;
  className?: string;
}

// ============================================
// Confidence Score - Subtle Dot Indicators
// ============================================

const CONFIDENCE_CONFIG = {
  red: {
    label: 'Needs Review',
    color: 'bg-rose-500',
    textColor: 'text-rose-400',
  },
  yellow: {
    label: 'In Progress',
    color: 'bg-amber-500',
    textColor: 'text-amber-400',
  },
  green: {
    label: 'Verified',
    color: 'bg-emerald-500',
    textColor: 'text-emerald-400',
  },
};

// ============================================
// Simple Markdown Renderer
// ============================================

function MarkdownRenderer({ content }: { content: string }) {
  const renderMarkdown = (text: string) => {
    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let inList = false;
    let listItems: React.ReactNode[] = [];

    const flushList = () => {
      if (inList && listItems.length > 0) {
        elements.push(
          <ul key={`list-${elements.length}`} className="ml-4 space-y-1 my-2">
            {listItems}
          </ul>
        );
        listItems = [];
        inList = false;
      }
    };

    lines.forEach((line, index) => {
      const trimmedLine = line.trim();

      // Headers
      if (trimmedLine.startsWith('### ')) {
        flushList();
        elements.push(
          <h3 key={index} className="text-base font-semibold text-[var(--text-primary)] mt-4 mb-2">
            {trimmedLine.replace('### ', '')}
          </h3>
        );
        return;
      }

      if (trimmedLine.startsWith('## ')) {
        flushList();
        elements.push(
          <h2 key={index} className="text-lg font-bold text-[var(--text-primary)] mt-5 mb-3">
            {trimmedLine.replace('## ', '')}
          </h2>
        );
        return;
      }

      if (trimmedLine.startsWith('# ')) {
        flushList();
        elements.push(
          <h1 key={index} className="text-xl font-bold text-[var(--text-primary)] mt-6 mb-4">
            {trimmedLine.replace('# ', '')}
          </h1>
        );
        return;
      }

      // Code inline
      if (trimmedLine.startsWith('`') && trimmedLine.endsWith('`')) {
        flushList();
        elements.push(
          <code key={index} className="px-1.5 py-0.5 bg-[var(--surface-2)] rounded text-sm text-indigo-300 font-mono">
            {trimmedLine.slice(1, -1)}
          </code>
        );
        return;
      }

      // Bullet points
      if (trimmedLine.startsWith('- ') || trimmedLine.startsWith('* ')) {
        inList = true;
        const content = trimmedLine.slice(2);
        listItems.push(
          <li key={index} className="flex items-start gap-2 text-[var(--text-secondary)]">
            <span className="text-indigo-400 mt-1.5 text-xs">●</span>
            <span dangerouslySetInnerHTML={{ __html: formatInline(content) }} />
          </li>
        );
        return;
      }

      // Numbered lists
      if (/^\d+\.\s/.test(trimmedLine)) {
        inList = true;
        const content = trimmedLine.replace(/^\d+\.\s/, '');
        listItems.push(
          <li key={index} className="flex items-start gap-2 text-[var(--text-secondary)]">
            <span className="text-indigo-400 mt-0.5 min-w-[1.5rem] text-sm">
              {trimmedLine.match(/^\d+/)?.[0]}.
            </span>
            <span dangerouslySetInnerHTML={{ __html: formatInline(content) }} />
          </li>
        );
        return;
      }

      // Empty lines
      if (trimmedLine === '') {
        flushList();
        elements.push(<div key={index} className="h-2" />);
        return;
      }

      // Regular paragraphs
      flushList();
      elements.push(
        <p 
          key={index} 
          className="text-[var(--text-secondary)] leading-relaxed"
          dangerouslySetInnerHTML={{ __html: formatInline(trimmedLine) }}
        />
      );
    });

    flushList();
    return elements;
  };

  const formatInline = (text: string): string => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong class="text-[var(--text-primary)]">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="italic">$1</em>')
      .replace(/`(.*?)`/g, '<code class="px-1 py-0.5 bg-[var(--surface-2)] rounded text-sm text-indigo-300 font-mono">$1</code>');
  };

  return <div className="prose prose-invert prose-sm max-w-none">{renderMarkdown(content)}</div>;
}

// ============================================
// NotesView Component
// ============================================

export default function NotesView({ courseId = 'adhd-basics', className = '' }: NotesViewProps) {
  const [notes, setNotes] = useState<KnowledgeNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedConfidence, setSelectedConfidence] = useState<'all' | 'red' | 'yellow' | 'green'>('all');
  const [showSearch, setShowSearch] = useState(false);

  // Fetch initial notes
  useEffect(() => {
    const fetchNotes = async () => {
      try {
        setIsLoading(true);
        const supabase = getBrowserClient();

        let query = supabase
          .from('knowledge_nodes')
          .select('*')
          .order('updated_at', { ascending: false });

        if (courseId !== 'all') {
          query = query.eq('course_id', courseId);
        }

        const { data, error } = await query;

        if (error) {
          throw error;
        }

        setNotes(data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch notes');
      } finally {
        setIsLoading(false);
      }
    };

    fetchNotes();
  }, [courseId]);

  // Subscribe to real-time updates
  useEffect(() => {
    const supabase = getBrowserClient();

    const subscription = supabase
      .channel(`knowledge_nodes:${courseId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'knowledge_nodes',
          filter: courseId !== 'all' ? `course_id=eq.${courseId}` : undefined,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newNote = payload.new as KnowledgeNode;
            setNotes((prev) => {
              if (prev.some((note) => note.id === newNote.id)) {
                return prev;
              }
              return [newNote, ...prev];
            });
          } else if (payload.eventType === 'UPDATE') {
            const updatedNote = payload.new as KnowledgeNode;
            setNotes((prev) =>
              prev.map((note) =>
                note.id === updatedNote.id ? updatedNote : note
              )
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedNote = payload.old as KnowledgeNode;
            setNotes((prev) => prev.filter((note) => note.id !== deletedNote.id));
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [courseId]);

  // Filter notes
  const filteredNotes = notes.filter((note) => {
    const matchesSearch = 
      note.topic.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesConfidence = 
      selectedConfidence === 'all' || note.confidence_score === selectedConfidence;

    return matchesSearch && matchesConfidence;
  });

  // Refresh notes
  const handleRefresh = async () => {
    setIsLoading(true);
    const supabase = getBrowserClient();
    
    let query = supabase
      .from('knowledge_nodes')
      .select('*')
      .order('updated_at', { ascending: false });

    if (courseId !== 'all') {
      query = query.eq('course_id', courseId);
    }

    const { data, error } = await query;
    
    if (!error && data) {
      setNotes(data);
    }
    setIsLoading(false);
  };

  // Loading state
  if (isLoading) {
    return (
      <div className={`flex items-center justify-center h-full ${className}`}>
        <div className="flex items-center gap-3 text-[var(--text-tertiary)]">
          <Sparkles className="w-5 h-5 animate-pulse" />
          <span className="text-sm">Loading knowledge...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={`flex items-center justify-center h-full ${className}`}>
        <div className="text-center">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto mb-3" />
          <p className="text-rose-400 mb-2 text-sm">Failed to load notes</p>
          <p className="text-[var(--text-tertiary)] text-xs">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-full bg-[var(--surface-0)] ${className}`}>
      {/* Header with Search Toggle */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--surface-3)]">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-[var(--text-primary)]">Knowledge</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-2)] text-[var(--text-muted)]">
            {filteredNotes.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowSearch(!showSearch)}
            className={`
              p-2 rounded-lg transition-colors
              ${showSearch 
                ? 'bg-[var(--surface-2)] text-[var(--text-primary)]' 
                : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] hover:bg-[var(--surface-2)]'
              }
            `}
            title="Search"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            onClick={handleRefresh}
            className="p-2 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] hover:bg-[var(--surface-2)] transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search & Filters - Expandable */}
      {showSearch && (
        <div className="px-4 py-3 border-b border-[var(--surface-3)] space-y-3 animate-fade-in">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search topics..."
              className="
                w-full pl-9 pr-9 py-2 rounded-xl
                bg-[var(--surface-2)] border border-[var(--surface-3)]
                text-[var(--text-primary)] placeholder-[var(--text-muted)]
                focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20
                text-sm
              "
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Confidence Filter - Pills */}
          <div className="flex gap-2">
            <button
              onClick={() => setSelectedConfidence('all')}
              className={`
                px-3 py-1.5 rounded-lg text-xs font-medium transition-all
                ${selectedConfidence === 'all'
                  ? 'bg-[var(--surface-3)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }
              `}
            >
              All
            </button>
            {(Object.keys(CONFIDENCE_CONFIG) as Array<'red' | 'yellow' | 'green'>).map((key) => (
              <button
                key={key}
                onClick={() => setSelectedConfidence(key)}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all
                  ${selectedConfidence === key
                    ? 'bg-[var(--surface-3)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }
                `}
              >
                <div className={`w-2 h-2 rounded-full ${CONFIDENCE_CONFIG[key].color}`} />
                {CONFIDENCE_CONFIG[key].label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Notes List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filteredNotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-[var(--text-tertiary)]">
            <div className="w-14 h-14 rounded-2xl bg-[var(--surface-2)] flex items-center justify-center mb-3">
              <Sparkles className="w-6 h-6 opacity-50" />
            </div>
            <p className="text-center text-sm">
              No knowledge nodes yet
            </p>
            <p className="text-xs mt-1 text-[var(--text-muted)]">
              AI will generate notes as you learn
            </p>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const config = CONFIDENCE_CONFIG[note.confidence_score];

            return (
              <div
                key={note.id}
                className="
                  bg-[var(--surface-1)] border border-[var(--surface-3)] rounded-xl overflow-hidden
                  hover:border-[var(--surface-4)] transition-colors
                "
              >
                {/* Note Header - Topic + Status Dot */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--surface-3)]">
                  <div className={`w-2 h-2 rounded-full ${config.color}`} title={config.label} />
                  <h4 className="font-medium text-[var(--text-primary)] flex-1">{note.topic}</h4>
                </div>

                {/* Note Content */}
                <div className="px-4 py-4">
                  <MarkdownRenderer content={note.content} />
                </div>

                {/* Note Footer - Minimal */}
                <div className="px-4 py-2 bg-[var(--surface-2)]/50 border-t border-[var(--surface-3)]">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="capitalize">{note.course_id.replace('-', ' ')}</span>
                    <span>{new Date(note.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Note Button */}
      <div className="px-4 py-3 border-t border-[var(--surface-3)] bg-[var(--surface-1)]">
        <button
          className="
            w-full flex items-center justify-center gap-2 px-4 py-2.5
            bg-[var(--surface-2)] border border-[var(--surface-3)] rounded-xl
            text-[var(--text-secondary)] text-sm font-medium
            hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)] transition-colors
          "
          onClick={() => {
            alert('Add note functionality coming soon');
          }}
        >
          <Plus className="w-4 h-4" />
          Add Knowledge Node
        </button>
      </div>
    </div>
  );
}

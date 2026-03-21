'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Send, AtSign, Lightbulb, Scale, Zap, Globe, Gavel, MessageCircleWarning, Image as ImageIcon } from 'lucide-react';

// ============================================
// Types
// ============================================

interface MentionInputProps {
  onSendMessage: (message: string) => void;
  isLoading?: boolean;
  sessionId?: string;
  className?: string;
  placeholder?: string;
}

interface Agent {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
}

// ============================================
// Available Agents
// ============================================

const AGENTS: Agent[] = [
  {
    id: 'Explainer',
    name: 'Explainer',
    description: 'Breaks down complex topics',
    icon: <Lightbulb className="w-4 h-4" />,
  },
  {
    id: 'Skeptic',
    name: 'Skeptic',
    description: 'Challenges assumptions',
    icon: <Scale className="w-4 h-4" />,
  },
  {
    id: 'Chaos',
    name: 'Chaos',
    description: 'Creative ideas',
    icon: <Zap className="w-4 h-4" />,
  },
  {
    id: 'RealWorld',
    name: 'RealWorld',
    description: 'Practical applications',
    icon: <Globe className="w-4 h-4" />,
  },
  {
    id: 'Judge',
    name: 'Judge',
    description: 'Synthesizes and decides',
    icon: <Gavel className="w-4 h-4" />,
  },
  {
    id: 'Sarcastic',
    name: 'Sarcastic',
    description: 'Witty commentary',
    icon: <MessageCircleWarning className="w-4 h-4" />,
  },
  {
    id: 'Memer',
    name: 'Memer',
    description: 'Creates visuals',
    icon: <ImageIcon className="w-4 h-4" />,
  },
];

// ============================================
// MentionInput Component
// ============================================

export default function MentionInput({
  onSendMessage,
  isLoading = false,
  className = '',
  placeholder = 'Message...',
}: MentionInputProps) {
  const [inputValue, setInputValue] = useState('');
  const [showAgentPopover, setShowAgentPopover] = useState(false);
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [filteredAgents, setFilteredAgents] = useState<Agent[]>(AGENTS);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  }, [inputValue]);

  // Handle input changes
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const cursorPosition = e.target.selectionStart;
    
    setInputValue(value);

    // Check if we're in a mention context
    const textBeforeCursor = value.slice(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');
    
    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
      
      // Check if there's a space after @ (which would end the mention)
      if (!textAfterAt.includes(' ')) {
        setMentionStartIndex(lastAtIndex);
        setShowMentionDropdown(true);
        setShowAgentPopover(false);
        
        // Filter agents based on typed text
        const searchTerm = textAfterAt.toLowerCase();
        const filtered = AGENTS.filter(
          (agent) =>
            agent.name.toLowerCase().includes(searchTerm) ||
            agent.description.toLowerCase().includes(searchTerm)
        );
        setFilteredAgents(filtered);
        setSelectedIndex(0);
      } else {
        setShowMentionDropdown(false);
        setMentionStartIndex(null);
      }
    } else {
      setShowMentionDropdown(false);
      setMentionStartIndex(null);
    }
  }, []);

  // Insert mention into text
  const insertMention = useCallback(
    (agent: Agent) => {
      if (mentionStartIndex === null) {
        // Direct insert from popover
        const textarea = textareaRef.current;
        if (!textarea) return;

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const mention = `@${agent.name} `;
        
        const newValue = inputValue.slice(0, start) + mention + inputValue.slice(end);
        setInputValue(newValue);
        setShowAgentPopover(false);
        
        setTimeout(() => {
          textarea.focus();
          const newPosition = start + mention.length;
          textarea.setSelectionRange(newPosition, newPosition);
        }, 0);
        return;
      }

      const beforeMention = inputValue.slice(0, mentionStartIndex);
      const afterMention = inputValue.slice(
        textareaRef.current?.selectionStart || mentionStartIndex
      );
      
      const newValue = `${beforeMention}@${agent.name} ${afterMention}`;
      setInputValue(newValue);
      setShowMentionDropdown(false);
      setMentionStartIndex(null);

      // Focus back on textarea and place cursor after the mention
      setTimeout(() => {
        if (textareaRef.current) {
          const newCursorPosition = mentionStartIndex + agent.name.length + 2;
          textareaRef.current.focus();
          textareaRef.current.setSelectionRange(newCursorPosition, newCursorPosition);
        }
      }, 0);
    },
    [inputValue, mentionStartIndex]
  );

  // Send message
  const handleSend = useCallback(() => {
    const trimmedMessage = inputValue.trim();
    if (trimmedMessage && !isLoading) {
      onSendMessage(trimmedMessage);
      setInputValue('');
      setShowMentionDropdown(false);
      setShowAgentPopover(false);
      
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  }, [inputValue, isLoading, onSendMessage]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (showMentionDropdown) {
        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            setSelectedIndex((prev) =>
              prev < filteredAgents.length - 1 ? prev + 1 : prev
            );
            break;
          case 'ArrowUp':
            e.preventDefault();
            setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
            break;
          case 'Enter':
            e.preventDefault();
            if (filteredAgents[selectedIndex]) {
              insertMention(filteredAgents[selectedIndex]);
            }
            break;
          case 'Escape':
            e.preventDefault();
            setShowMentionDropdown(false);
            break;
          case 'Tab':
            e.preventDefault();
            if (filteredAgents[selectedIndex]) {
              insertMention(filteredAgents[selectedIndex]);
            }
            break;
        }
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [filteredAgents, handleSend, insertMention, selectedIndex, showMentionDropdown]
  );

  // Click outside to close popovers
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        !textareaRef.current?.contains(event.target as Node)
      ) {
        setShowAgentPopover(false);
      }
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        !textareaRef.current?.contains(event.target as Node)
      ) {
        setShowMentionDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className={`relative ${className}`}>
      {/* Agent Selection Popover (from @ button) */}
      {showAgentPopover && (
        <div
          ref={popoverRef}
          className="absolute bottom-full left-0 mb-3 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden z-50 w-64"
        >
          <div className="px-3 py-2.5 text-xs text-zinc-500 border-b border-zinc-800 font-medium">
            Select an agent
          </div>
          <div className="max-h-60 overflow-y-auto py-1">
            {AGENTS.map((agent) => (
              <button
                key={agent.id}
                onClick={() => insertMention(agent)}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-zinc-800/50 transition-colors"
              >
                <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700">
                  <span className="text-zinc-400">{agent.icon}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-zinc-200 font-medium">{agent.name}</div>
                  <div className="text-xs text-zinc-500 truncate">
                    {agent.description}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Inline Mention Dropdown (from typing @) */}
      {showMentionDropdown && filteredAgents.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute bottom-full left-0 right-0 mb-3 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden z-50 max-h-52"
        >
          <div className="px-3 py-2 text-xs text-zinc-500 border-b border-zinc-800">
            Select an agent
          </div>
          {filteredAgents.map((agent, index) => (
            <button
              key={agent.id}
              onClick={() => insertMention(agent)}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 text-left
                transition-colors duration-150
                ${index === selectedIndex ? 'bg-zinc-800' : 'hover:bg-zinc-800/50'}
                ${index !== filteredAgents.length - 1 ? 'border-b border-zinc-800/50' : ''}
              `}
            >
              <div className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700">
                <span className="text-zinc-400">{agent.icon}</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-zinc-200 font-medium">{agent.name}</div>
                <div className="text-xs text-zinc-500 truncate">
                  {agent.description}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Input Bar */}
      <div 
        className={`
          flex items-end gap-2 bg-zinc-900 border rounded-3xl px-2 py-2 transition-all duration-200
          ${isFocused 
            ? 'border-zinc-700 bg-zinc-900' 
            : 'border-zinc-800'
          }
        `}
      >
        {/* @ Button */}
        <button
          onClick={() => {
            setShowAgentPopover(!showAgentPopover);
            setShowMentionDropdown(false);
          }}
          className={`
            flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center
            transition-all duration-200
            ${showAgentPopover 
              ? 'bg-zinc-800 text-zinc-200' 
              : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
            }
          `}
        >
          <AtSign className="w-5 h-5" />
        </button>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={placeholder}
          disabled={isLoading}
          rows={1}
          className="
            flex-1 bg-transparent text-zinc-200 placeholder-zinc-600
            resize-none outline-none py-2 px-1
            text-[15px] leading-relaxed min-h-[20px] max-h-[120px]
          "
        />

        {/* Send Button */}
        <button
          onClick={handleSend}
          disabled={!inputValue.trim() || isLoading}
          className={`
            flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center
            transition-all duration-200
            ${inputValue.trim() && !isLoading
              ? 'bg-zinc-100 text-zinc-900 hover:bg-white'
              : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
            }
          `}
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-zinc-600 border-t-zinc-400 rounded-full animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}

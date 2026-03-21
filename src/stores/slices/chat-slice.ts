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

import { AgentRole } from './agent';

export type { AgentRole };

/**
 * Event types for the Event Loop architecture
 */

export type EventType = 
  | 'USER_MESSAGE'
  | 'AGENT_RESPONSE'
  | 'AGENT_MENTION'
  | 'CONVERSATION_COMPLETE'
  | 'MAX_TURNS_REACHED'
  | 'CIRCULAR_REFERENCE_DETECTED'
  | 'SYSTEM_MESSAGE'
  | 'ERROR';

export interface ConversationEvent {
  id: string;
  type: EventType;
  sessionId: string;
  turn: number;
  payload: {
    agentRole: AgentRole;
    content: string[]; // Array of short text messages (changed from single string)
    taggedAgents: AgentRole[];
    inResponseTo?: string; // Event ID
  };
  metadata: {
    timestamp: Date;
    processingTimeMs: number;
    model: string;
    tokensUsed?: number;
    // Memer-specific metadata
    imageUrl?: string;
    promptUsed?: string;
    // Allow additional metadata for extensibility
    [key: string]: unknown;
  };
}

export interface EventLoopState {
  sessionId: string;
  currentTurn: number;
  maxTurns: number;
  eventHistory: string[]; // Event IDs
  visitedAgents: Map<AgentRole, number>;
  lastThreeAgents: AgentRole[];
  isRunning: boolean;
  status: 'active' | 'completed' | 'max_turns_reached' | 'error';
}

export interface ConversationSummary {
  totalTurns: number;
  agentsInvolved: AgentRole[];
  completed: boolean;
  stoppedReason?: 'complete' | 'max_turns' | 'circular_reference' | 'error';
}

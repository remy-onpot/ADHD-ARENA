import { createAdminClient } from '@/utils/supabase/server';
import { type ConversationEvent, type EventType } from '@/types/events';
import type { Database, Json } from '@/utils/supabase/database.types';
import { PersistenceError } from '@/utils/errors/AppError';

type ConversationSessionInsert =
  Database['public']['Tables']['conversation_sessions']['Insert'];
type ConversationSessionUpdate =
  Database['public']['Tables']['conversation_sessions']['Update'];
type RawDebateInsert = Database['public']['Tables']['raw_debates']['Insert'];
type RawDebateRow = Database['public']['Tables']['raw_debates']['Row'];
type JsonObject = { [key: string]: Json | undefined };

const EVENT_TYPES: EventType[] = [
  'USER_MESSAGE',
  'AGENT_RESPONSE',
  'AGENT_MENTION',
  'CONVERSATION_COMPLETE',
  'MAX_TURNS_REACHED',
  'CIRCULAR_REFERENCE_DETECTED',
  'ERROR',
];

function isEventType(value: string): value is EventType {
  return EVENT_TYPES.includes(value as EventType);
}

function isJsonValue(value: unknown): value is Json {
  if (
    value === null
    || typeof value === 'string'
    || typeof value === 'number'
    || typeof value === 'boolean'
  ) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.every(isJsonValue);
  }

  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).every(
      (nestedValue) => nestedValue === undefined || isJsonValue(nestedValue)
    );
  }

  return false;
}

function isJsonObject(value: Json | null | undefined): value is JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function serializeEventMetadata(event: ConversationEvent): JsonObject {
  const metadata: JsonObject = {
    type: event.type,
    timestamp: event.metadata.timestamp.toISOString(),
    processingTimeMs: event.metadata.processingTimeMs,
    model: event.metadata.model,
  };

  if (typeof event.metadata.tokensUsed === 'number') {
    metadata.tokensUsed = event.metadata.tokensUsed;
  }

  for (const [key, value] of Object.entries(event.metadata)) {
    if (key in metadata || value === undefined) {
      continue;
    }

    if (value instanceof Date) {
      metadata[key] = value.toISOString();
      continue;
    }

    if (isJsonValue(value)) {
      metadata[key] = value;
    }
  }

  return metadata;
}

/**
 * Repository for persisting conversation events
 */
export class EventRepository {
  /**
   * Save an event to the database
   * Content is stored as JSON string to support array format
   */
  async save(event: ConversationEvent): Promise<void> {
    const supabase = createAdminClient();
    
    // Store content as JSON string to support array format in string column
    const contentToStore = Array.isArray(event.payload.content)
      ? JSON.stringify(event.payload.content)
      : event.payload.content;
    
    const insertData: RawDebateInsert = {
      session_id: event.sessionId,
      agent_role: event.payload.agentRole as RawDebateInsert['agent_role'],
      content: contentToStore,
      tagged_agents: event.payload.taggedAgents,
      turn_number: event.turn,
      event_id: event.id,
      in_response_to: event.payload.inResponseTo || null,
      created_at: event.metadata.timestamp.toISOString(),
      metadata: serializeEventMetadata(event),
    };
    
    const { error } = await supabase.from('raw_debates').insert(insertData as never);
    
    if (error) {
      console.error('[EventRepository] Failed to save event:', error);
      throw new PersistenceError(`Failed to save event: ${error.message}`);
    }
    
  }
  
  /**
   * Get events by session ID
   */
  async getBySession(sessionId: string): Promise<ConversationEvent[]> {
    const supabase = createAdminClient();
    
    const { data, error } = await supabase
      .from('raw_debates')
      .select('*')
      .eq('session_id', sessionId)
      .order('turn_number', { ascending: true })
      .order('created_at', { ascending: true });
    
    if (error) {
      throw new PersistenceError(`Failed to fetch events: ${error.message}`);
    }
    
    return (data || []).map(this.mapToEvent);
  }
  
  /**
   * Initialize or update conversation session
   */
  async initSession(sessionId: string, maxTurns: number): Promise<void> {
    const supabase = createAdminClient();
    
    const upsertData: ConversationSessionInsert = {
      session_id: sessionId,
      max_turns: maxTurns,
      current_turn: 0,
      status: 'active',
      updated_at: new Date().toISOString(),
    };
    
    const { error } = await supabase
      .from('conversation_sessions')
      .upsert(upsertData as never, { onConflict: 'session_id' });
    
    if (error) {
      console.error('[EventRepository] Failed to init session:', error);
    }
  }
  
  /**
   * Update session status
   */
  async updateSessionStatus(
    sessionId: string, 
    status: 'active' | 'completed' | 'max_turns_reached' | 'error',
    currentTurn: number
  ): Promise<void> {
    const supabase = createAdminClient();
    
    const updateData: ConversationSessionUpdate = {
      status,
      current_turn: currentTurn,
      updated_at: new Date().toISOString(),
    };
    
    const { error } = await supabase
      .from('conversation_sessions')
      .update(updateData as never)
      .eq('session_id', sessionId);
    
    if (error) {
      console.error('[EventRepository] Failed to update session:', error);
    }
  }
  
  /**
   * Map database row to ConversationEvent
   * Handles both old format (string) and new format (JSON array)
   */
  private mapToEvent(row: RawDebateRow): ConversationEvent {
    const metadata = isJsonObject(row.metadata) ? row.metadata : {};
    const rawType = typeof metadata.type === 'string' ? metadata.type : undefined;
    const processingTimeMs =
      typeof metadata.processingTimeMs === 'number' ? metadata.processingTimeMs : 0;
    const model = typeof metadata.model === 'string' ? metadata.model : 'unknown';
    const tokensUsed =
      typeof metadata.tokensUsed === 'number' ? metadata.tokensUsed : undefined;

    // Parse content - handle both old string format and new JSON array format
    let parsedContent: string[];
    try {
      const parsed = JSON.parse(row.content);
      parsedContent = Array.isArray(parsed) ? parsed : [row.content];
    } catch {
      // If parsing fails, it's old format (plain string)
      parsedContent = [row.content];
    }

    return {
      id: row.event_id ?? row.id,
      type: rawType && isEventType(rawType) ? rawType : 'AGENT_RESPONSE',
      sessionId: row.session_id,
      turn: row.turn_number || 0,
      payload: {
        agentRole: row.agent_role as ConversationEvent['payload']['agentRole'],
        content: parsedContent,
        taggedAgents: row.tagged_agents as ConversationEvent['payload']['taggedAgents'],
        inResponseTo: row.in_response_to ?? undefined,
      },
      metadata: {
        timestamp: new Date(row.created_at),
        processingTimeMs,
        model,
        tokensUsed,
      },
    };
  }
}

// Export singleton
export const eventRepository = new EventRepository();

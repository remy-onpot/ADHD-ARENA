import { NextRequest, NextResponse } from 'next/server';
import { ChatMessageSchema } from '@/utils/validators/chat-schema';
import { EventLoopService } from '@/services/event-loop/event-loop.service';
import { AppError, EventLoopError, ValidationError } from '@/utils/errors/AppError';
import { eventRepository } from '@/services/persistence/event-repository';
import type { ConversationEvent } from '@/types/events';

/**
 * Transform ConversationEvent to ChatMessage format for the UI
 */
function eventToChatMessage(event: ConversationEvent) {
  return {
    id: event.id,
    created_at: event.metadata.timestamp.toISOString(),
    session_id: event.sessionId,
    agent_role: event.payload.agentRole,
    content: event.payload.content,
    tagged_agents: event.payload.taggedAgents,
    turn_number: event.turn,
    metadata: {
      type: event.type,
      processingTimeMs: event.metadata.processingTimeMs,
      model: event.metadata.model,
      tokensUsed: event.metadata.tokensUsed,
    },
  };
}

/**
 * POST /api/chat
 * 
 * Start a multi-agent conversation using the Event Loop.
 * This endpoint processes the user message and initiates a conversation
 * that may involve multiple AI agents responding to each other.
 */
export async function POST(request: NextRequest) {
  try {
    // Parse and validate request body
    const body = await request.json();
    const parsed = ChatMessageSchema.safeParse(body);
    
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      return NextResponse.json(
        { 
          success: false,
          error: 'Validation failed', 
          details: errors 
        },
        { status: 400 }
      );
    }
    
    const { message, sessionId, taggedAgents, maxTurns } = parsed.data;
    
    console.log(`[API] Starting conversation for session ${sessionId}`);
    console.log(`[API] Message: "${message.substring(0, 50)}..."`);
    console.log(`[API] Tagged agents: ${taggedAgents.join(', ') || 'none'}`);
    console.log(`[API] Max turns: ${maxTurns}`);
    
    // Initialize Event Loop
    const eventLoop = new EventLoopService(sessionId, maxTurns);
    
    // Run the conversation (this may take a while as multiple agents respond)
    const { events, summary } = await eventLoop.start(message, taggedAgents);
    
    console.log(`[API] Conversation complete: ${summary.totalTurns} turns, agents: ${summary.agentsInvolved.join(', ')}`);
    
    // Transform events to ChatMessage format for the UI
    const messages = events.map(eventToChatMessage);
    
    // Return all messages that were generated
    return NextResponse.json({
      success: true,
      data: {
        events: messages,
        summary,
      },
    });
    
  } catch (error) {
    console.error('[API] Event loop error:', error);
    
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status: 400 }
      );
    }
    
    if (error instanceof EventLoopError) {
      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status: 409 }
      );
    }
    
    if (error instanceof AppError) {
      return NextResponse.json(
        { success: false, error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    
    // Unknown error - don't leak details in production
    return NextResponse.json(
      { 
        success: false,
        error: 'Internal server error',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/chat?sessionId=xxx
 * 
 * Retrieve chat history for a session.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    const limit = parseInt(searchParams.get('limit') || '100', 10);
    
    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: 'sessionId is required' },
        { status: 400 }
      );
    }
    
    const events = await eventRepository.getBySession(sessionId);
    
    // Transform to ChatMessage format for the UI
    const messages = events.map(eventToChatMessage);
    
    return NextResponse.json({
      success: true,
      data: messages.slice(-limit),
    });
    
  } catch (error) {
    console.error('[API] Error fetching chat history:', error);
    
    return NextResponse.json(
      { 
        success: false,
        error: 'Failed to fetch chat history',
        code: 'PERSISTENCE_ERROR',
      },
      { status: 500 }
    );
  }
}

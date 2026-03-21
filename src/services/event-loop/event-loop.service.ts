import { v4 as uuidv4 } from 'uuid';
import { ProviderAIService } from '../ai/provider-ai-service';
import { MemerService } from '../ai/memer-service';
import { AgentRouter } from '../chat/agent-router';
import { EventRepository } from '../persistence/event-repository';
import { 
  ConversationEvent, 
  EventLoopState, 
  AgentRole,
  EventType,
  ConversationSummary 
} from '@/types/events';
import { EventLoopError } from '@/utils/errors/AppError';

const MAX_TURNS_DEFAULT = 10;
const MAX_AGENT_VISITS = 3;
const CONTEXT_MESSAGE_COUNT = 5;

/**
 * Event Loop Service - Core multi-agent conversation engine
 * 
 * This service implements an event loop that:
 * 1. Processes user messages
 * 2. Routes to appropriate AI agents
 * 3. Detects @mentions in responses
 * 4. Chains agent responses in a conversation
 * 5. Persists each step to the database
 */
export class EventLoopService {
  private aiService: ProviderAIService;
  private memerService: MemerService;
  private agentRouter: AgentRouter;
  private eventRepository: EventRepository;
  private state: EventLoopState;
  private events: ConversationEvent[] = [];
  
  constructor(sessionId: string, maxTurns: number = MAX_TURNS_DEFAULT) {
    this.aiService = new ProviderAIService();
    this.memerService = new MemerService();
    this.agentRouter = new AgentRouter();
    this.eventRepository = new EventRepository();
    this.state = {
      sessionId,
      currentTurn: 0,
      maxTurns,
      eventHistory: [],
      visitedAgents: new Map(),
      lastThreeAgents: [],
      isRunning: false,
      status: 'active',
    };
  }
  
  /**
   * Start the event loop with a user message
   */
  async start(
    userMessage: string, 
    initialTaggedAgents: AgentRole[] = []
  ): Promise<{ events: ConversationEvent[]; summary: ConversationSummary }> {
    if (this.state.isRunning) {
      throw new EventLoopError('Event loop is already running for this session');
    }
    
    this.state.isRunning = true;
    
    // Initialize session in database
    await this.eventRepository.initSession(this.state.sessionId, this.state.maxTurns);
    
    // 1. Create initial user event
    // User messages are still single strings, wrap in array for consistency
    const userEvent = await this.createEvent('USER_MESSAGE', {
      agentRole: 'User',
      content: [userMessage],
      taggedAgents: initialTaggedAgents,
    });
    this.events.push(userEvent);
    await this.persistEvent(userEvent);
    
    // 2. Determine first agent to respond
    let currentAgent: AgentRole = initialTaggedAgents[0] || this.agentRouter.route(userMessage).role;
    let currentMessage = userMessage;
    let inResponseTo = userEvent.id;
    
    console.log(`[EventLoop] Starting conversation, first agent: ${currentAgent}`);
    
    // 3. MAIN EVENT LOOP
    try {
      while (this.shouldContinue()) {
        this.state.currentTurn++;
        
        console.log(`[EventLoop] Turn ${this.state.currentTurn}/${this.state.maxTurns}: ${currentAgent}`);
        
        // Process agent turn
        const responseEvent = await this.processAgentTurn(
          currentAgent,
          currentMessage,
          inResponseTo
        );
        
        this.events.push(responseEvent);
        this.state.eventHistory.push(responseEvent.id);
        
        // Persist immediately for real-time updates
        await this.persistEvent(responseEvent);
        
        // Track agent visit
        this.trackAgentVisit(currentAgent);
        
        // Check for mentions in response
        const nextAgent = this.determineNextAgent(responseEvent);
        
        if (!nextAgent) {
          console.log('[EventLoop] No more agents tagged, conversation complete');
          this.state.status = 'completed';
          break;
        }
        
        // Check for circular references (A→B→A pattern)
        if (this.isCircularReference(nextAgent)) {
          console.log(`[EventLoop] Circular reference detected. Calling the Judge.`);
          
          // Create a system event so the UI knows what happened
          const circularEvent = await this.createEvent('SYSTEM_MESSAGE', {
            agentRole: 'System',
            content: [`*Interrupting loop between agents. Passing to Judge for resolution.*`],
            taggedAgents: [],
          });
          this.events.push(circularEvent);
          await this.persistEvent(circularEvent);
          
          // Force the next agent to be the Judge
          currentAgent = 'Judge';
          currentMessage = "Summarize this argument and provide a final verdict or ask the user a clarifying question.";
          inResponseTo = circularEvent.id;
          continue; // Keep the loop alive!
        }
        
        // Check if agent has exceeded visit limit
        const visits = this.state.visitedAgents.get(nextAgent) || 0;
        if (visits >= MAX_AGENT_VISITS) {
          console.log(`[EventLoop] Agent ${nextAgent} has exceeded visit limit. Calling the Judge.`);
          
          // Create a system event so the UI knows what happened
          const limitEvent = await this.createEvent('SYSTEM_MESSAGE', {
            agentRole: 'System',
            content: [`*Agent ${nextAgent} has reached the participation limit. Passing to Judge to wrap up.*`],
            taggedAgents: [],
          });
          this.events.push(limitEvent);
          await this.persistEvent(limitEvent);
          
          // Force the next agent to be the Judge
          currentAgent = 'Judge';
          currentMessage = "Summarize the key points discussed and provide a final verdict or ask the user a clarifying question.";
          inResponseTo = limitEvent.id;
          continue; // Keep the loop alive!
        }
        
        currentAgent = nextAgent;
        
        // Update loop variables for next iteration
        // Join messages for context in next turn
        currentMessage = responseEvent.payload.content.join(' ');
        inResponseTo = responseEvent.id;
      }
      
      // Check if we hit max turns
      if (this.state.currentTurn >= this.state.maxTurns && this.state.status === 'active') {
        this.state.status = 'max_turns_reached';
        console.log('[EventLoop] Max turns reached');
        
        const maxTurnsEvent = await this.createEvent('MAX_TURNS_REACHED', {
          agentRole: 'User',
          content: [`[System: Maximum conversation length (${this.state.maxTurns} turns) reached.]`],
          taggedAgents: [],
        });
        this.events.push(maxTurnsEvent);
      }
      
    } catch (error) {
      this.state.status = 'error';
      console.error('[EventLoop] Error in event loop:', error);
      throw error;
    } finally {
      this.state.isRunning = false;
      
      // Update session status in database
      await this.eventRepository.updateSessionStatus(
        this.state.sessionId,
        this.state.status,
        this.state.currentTurn
      );
    }
    
    // 4. Build summary
    const summary = this.buildSummary();
    
    return { events: this.events, summary };
  }
  
  /**
   * Process a single agent turn
   */
  private async processAgentTurn(
    agentRole: AgentRole,
    message: string,
    inResponseTo: string
  ): Promise<ConversationEvent> {
    const startTime = Date.now();
    
    // Handle Memer agent specially - generates images instead of text
    if (agentRole === 'Memer') {
      return this.processMemerTurn(message, inResponseTo, startTime);
    }
    
    // Build conversation context (last N messages)
    const context = this.buildContext();
    
    // Get agent configuration
    const agentConfig = this.agentRouter.getConfig(agentRole);
    
    // Generate AI response
    const response = await this.aiService.generateResponse(
      agentConfig,
      message,
      context
    );
    
    // Extract mentions from taggedAgents in the response
    // Map string mentions to AgentRole enum
    const taggedAgents = this.parseTaggedAgents(response.taggedAgents);
    
    const processingTime = Date.now() - startTime;
    
    return this.createEvent('AGENT_RESPONSE', {
      agentRole,
      content: response.content,
      taggedAgents,
      inResponseTo,
    }, {
      processingTimeMs: processingTime,
      tokensUsed: response.tokensUsed,
      model: `${response.provider}/${response.model}`,
    });
  }

  /**
   * Parse tagged agents from string array to AgentRole enum
   */
  private parseTaggedAgents(taggedAgents: string[]): AgentRole[] {
    const validAgents: AgentRole[] = ['Explainer', 'Skeptic', 'Chaos', 'RealWorld', 'Judge', 'Sarcastic', 'Memer'];
    const results: AgentRole[] = [];
    
    for (const tag of taggedAgents) {
      // Remove @ prefix if present
      const cleanTag = tag.replace(/^@/, '');
      if (validAgents.includes(cleanTag as AgentRole)) {
        results.push(cleanTag as AgentRole);
      }
    }
    
    return Array.from(new Set(results));
  }

  /**
   * Process a Memer agent turn (generates images)
   */
  private async processMemerTurn(
    message: string,
    inResponseTo: string,
    startTime: number
  ): Promise<ConversationEvent> {
    console.log('[EventLoop] Processing Memer turn - generating visual...');
    
    // Generate visual using MemerService
    const result = await this.memerService.generateVisual(message);
    
    const processingTime = Date.now() - startTime;
    
    // Extract mentions from the markdown content (unlikely but possible)
    const taggedAgents = this.agentRouter.extractMentions(result.markdownContent);
    
    return this.createEvent('AGENT_RESPONSE', {
      agentRole: 'Memer',
      content: [result.markdownContent],
      taggedAgents,
      inResponseTo,
    }, {
      processingTimeMs: processingTime,
      tokensUsed: 0, // Image generation doesn't use tokens in the same way
      model: 'nvidia-flux-1',
      imageUrl: result.imageUrl,
      promptUsed: result.promptUsed,
    });
  }
  
  /**
   * Build conversation context from recent events
   */
  private buildContext(): string {
    // Get last N agent responses for context
    const recentEvents = this.events
      .filter(e => e.payload.agentRole !== 'User')
      .slice(-CONTEXT_MESSAGE_COUNT);
    
    if (recentEvents.length === 0) {
      return '';
    }
    
    return recentEvents.map(event => {
      const content = event.payload.content.join(' ');
      return `[${event.payload.agentRole}]: ${content}`;
    }).join('\n');
  }
  
  /**
   * Determine if the loop should continue
   */
  private shouldContinue(): boolean {
    return this.state.currentTurn < this.state.maxTurns;
  }
  
  /**
   * Determine the next agent from the response's taggedAgents
   */
  private determineNextAgent(lastEvent: ConversationEvent): AgentRole | null {
    const { taggedAgents, agentRole } = lastEvent.payload;
    
    // Filter out self-references
    const validMentions = taggedAgents.filter(tag => tag !== agentRole);
    
    if (validMentions.length === 0) {
      return null;
    }
    
    // Priority: First mentioned agent that hasn't exceeded visit limit
    for (const agent of validMentions) {
      const visits = this.state.visitedAgents.get(agent) || 0;
      if (visits < MAX_AGENT_VISITS) {
        return agent;
      }
    }
    
    // All mentioned agents have exceeded limit - return null to trigger Judge intervention
    return null;
  }
  
  /**
   * Find an alternative agent when the primary is at limit
   */
  private findAlternativeAgent(taggedAgents: AgentRole[], excludedAgent: AgentRole): AgentRole | null {
    const alternatives = taggedAgents.filter(tag => 
      tag !== excludedAgent && 
      (this.state.visitedAgents.get(tag) || 0) < MAX_AGENT_VISITS
    );
    
    return alternatives[0] || null;
  }
  
  /**
   * Check for circular references (A→B→A pattern)
   */
  private isCircularReference(nextAgent: AgentRole): boolean {
    const lastThree = this.state.lastThreeAgents;
    
    // Simple check: if next agent is same as 2 turns ago (A→B→A)
    if (lastThree.length >= 2 && lastThree[lastThree.length - 2] === nextAgent) {
      return true;
    }
    
    // Check for immediate back-and-forth
    if (lastThree.length > 0 && lastThree[lastThree.length - 1] === nextAgent) {
      return true;
    }
    
    return false;
  }
  
  /**
   * Track agent visit frequency
   */
  private trackAgentVisit(agent: AgentRole): void {
    const current = this.state.visitedAgents.get(agent) || 0;
    this.state.visitedAgents.set(agent, current + 1);
    
    // Update last three
    this.state.lastThreeAgents.push(agent);
    if (this.state.lastThreeAgents.length > 3) {
      this.state.lastThreeAgents.shift();
    }
  }
  
  /**
   * Create a conversation event
   */
  private async createEvent(
    type: EventType,
    payload: ConversationEvent['payload'],
    metadata?: Partial<ConversationEvent['metadata']>
  ): Promise<ConversationEvent> {
    return {
      id: uuidv4(),
      type,
      sessionId: this.state.sessionId,
      turn: this.state.currentTurn,
      payload,
      metadata: {
        timestamp: new Date(),
        processingTimeMs: metadata?.processingTimeMs || 0,
        model: process.env.OPENAI_MODEL || 'gpt-4',
        tokensUsed: metadata?.tokensUsed,
      },
    };
  }
  
  /**
   * Persist event to database
   */
  private async persistEvent(event: ConversationEvent): Promise<void> {
    try {
      await this.eventRepository.save(event);
    } catch (error) {
      // Log but don't throw - we want to continue even if persistence fails
      console.error('[EventLoop] Failed to persist event:', error);
    }
  }
  
  /**
   * Build conversation summary
   */
  private buildSummary(): ConversationSummary {
    const agentEvents = this.events.filter(e => e.type === 'AGENT_RESPONSE');
    const agentsInvolved = Array.from(new Set(agentEvents.map(e => e.payload.agentRole)));
    
    let stoppedReason: ConversationSummary['stoppedReason'] = 'complete';
    if (this.state.status === 'max_turns_reached') {
      stoppedReason = 'max_turns';
    } else if (this.state.status === 'error') {
      stoppedReason = 'error';
    }
    
    return {
      totalTurns: agentEvents.length,
      agentsInvolved,
      completed: this.state.status === 'completed',
      stoppedReason,
    };
  }
  
  /**
   * Get current state (for monitoring/debugging)
   */
  getState(): EventLoopState {
    return { ...this.state };
  }
}

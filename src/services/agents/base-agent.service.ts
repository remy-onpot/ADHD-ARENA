/**
 * Base Agent Service
 * 
 * Abstract base class for all agent services.
 * Provides common functionality for agent operations.
 */

import { AgentConfig, AgentRole } from '@/types/agent';
import { ProviderAIService, GenerateResult } from '../ai/provider-ai-service';

export interface AgentResponse {
  content: string[]; // Array of short messages (changed from single string)
  taggedAgents: string[];
  metadata: {
    tokensUsed: number;
    latencyMs: number;
    model: string;
    provider: string;
  };
}

export abstract class BaseAgentService {
  protected aiService: ProviderAIService;
  protected config: AgentConfig;

  constructor(config: AgentConfig) {
    this.aiService = new ProviderAIService();
    this.config = config;
  }

  /**
   * Generate a response from this agent
   */
  async generateResponse(message: string, context: string): Promise<AgentResponse> {
    const result = await this.aiService.generateResponse(
      this.config,
      message,
      context
    );

    return {
      content: result.content,
      taggedAgents: result.taggedAgents,
      metadata: {
        tokensUsed: result.tokensUsed,
        latencyMs: result.latencyMs,
        model: result.model,
        provider: result.provider,
      },
    };
  }

  /**
   * Get the agent's role
   */
  getRole(): AgentRole {
    return this.config.role;
  }

  /**
   * Get the agent's configuration
   */
  getConfig(): AgentConfig {
    return this.config;
  }

  /**
   * Get the agent's system prompt
   */
  getSystemPrompt(): string {
    return this.config.systemPrompt;
  }

  /**
   * Check if this agent should handle a given message
   * Override in subclasses for custom logic
   */
  shouldHandle(message: string): boolean {
    const lowerMessage = message.toLowerCase();
    
    // Check for explicit mention
    if (lowerMessage.includes(`@${this.config.role.toLowerCase()}`)) {
      return true;
    }
    
    return this.matchesHeuristics(lowerMessage);
  }

  /**
   * Heuristic matching for message routing
   * Must be implemented by subclasses
   */
  protected abstract matchesHeuristics(message: string): boolean;
}

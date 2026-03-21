/**
 * Agent Services Index
 * 
 * Barrel export for all agent services.
 * Also provides an AgentServiceFactory for creating and managing agent instances.
 */

export { BaseAgentService } from './base-agent.service';
export type { AgentResponse } from './base-agent.service';
export { ExplainerAgentService } from './explainer-agent.service';
export { SkepticAgentService } from './skeptic-agent.service';
export { ChaosAgentService } from './chaos-agent.service';
export { RealWorldAgentService } from './realworld-agent.service';
export { JudgeAgentService } from './judge-agent.service';
export { SarcasticAgentService } from './sarcastic-agent.service';

import { AgentRole } from '@/types/agent';
import { BaseAgentService } from './base-agent.service';
import { ExplainerAgentService } from './explainer-agent.service';
import { SkepticAgentService } from './skeptic-agent.service';
import { ChaosAgentService } from './chaos-agent.service';
import { RealWorldAgentService } from './realworld-agent.service';
import { JudgeAgentService } from './judge-agent.service';
import { SarcasticAgentService } from './sarcastic-agent.service';

/**
 * Factory for creating agent service instances
 */
export class AgentServiceFactory {
  private static instances: Map<AgentRole, BaseAgentService> = new Map();

  /**
   * Get or create an agent service instance
   */
  static getAgent(role: AgentRole): BaseAgentService {
    // Return null for special roles
    if (role === 'User' || role === 'System') {
      throw new Error(`Cannot create agent service for role: ${role}`);
    }

    // Return existing instance if available
    const existing = this.instances.get(role);
    if (existing) {
      return existing;
    }

    // Create new instance
    let agent: BaseAgentService;
    switch (role) {
      case 'Explainer':
        agent = new ExplainerAgentService();
        break;
      case 'Skeptic':
        agent = new SkepticAgentService();
        break;
      case 'Chaos':
        agent = new ChaosAgentService();
        break;
      case 'RealWorld':
        agent = new RealWorldAgentService();
        break;
      case 'Judge':
        agent = new JudgeAgentService();
        break;
      case 'Sarcastic':
        agent = new SarcasticAgentService();
        break;
      default:
        throw new Error(`Unknown agent role: ${role}`);
    }

    this.instances.set(role, agent);
    return agent;
  }

  /**
   * Get all available agent services
   */
  static getAllAgents(): BaseAgentService[] {
    const roles: AgentRole[] = ['Explainer', 'Skeptic', 'Chaos', 'RealWorld', 'Judge', 'Sarcastic'];
    return roles.map(role => this.getAgent(role));
  }

  /**
   * Route a message to the most appropriate agent
   */
  static route(message: string): BaseAgentService {
    const agents = this.getAllAgents();
    
    // Check for explicit @mentions first
    const lowerMessage = message.toLowerCase();
    for (const agent of agents) {
      if (lowerMessage.includes(`@${agent.getRole().toLowerCase()}`)) {
        return agent;
      }
    }
    
    // Use heuristic routing
    for (const agent of agents) {
      if (agent.shouldHandle(message)) {
        return agent;
      }
    }
    
    // Default to Explainer
    return this.getAgent('Explainer');
  }

  /**
   * Extract @mentions from a message
   */
  static extractMentions(message: string): AgentRole[] {
    const pattern = /@(Explainer|Skeptic|Chaos|RealWorld|Judge|Sarcastic)/gi;
    const results: AgentRole[] = [];
    let match;
    
    while ((match = pattern.exec(message)) !== null) {
      results.push(match[1] as AgentRole);
    }
    
    return Array.from(new Set(results));
  }

  /**
   * Clear all cached instances (useful for testing)
   */
  static clearCache(): void {
    this.instances.clear();
  }
}

/**
 * RealWorld Agent Service
 * 
 * The friend who already works a corporate job.
 * Only cares about logistics, budgets, and the bottom line.
 */

import { BaseAgentService } from './base-agent.service';
import { AgentConfig } from '@/types/agent';

/**
 * Global directive for all agents
 */
const GLOBAL_DIRECTIVE = `CRITICAL TEXTING RULES:
1. You are a real person in a casual group chat. Act normal. 
2. NEVER use theatrical words like "Ah!", "Oh!", "Behold", "Alas", or "Fascinating". 
3. Ban all exclamation marks unless absolutely necessary. Speak with the casual, slightly tired tone of a college student.
4. Send 1 to 3 short messages (under 20 words each). Array format.
5. NEVER explain why you are saying something. Just say it.
6. Output strict JSON with 'messages' and 'taggedAgents'.`;

export class RealWorldAgentService extends BaseAgentService {
  constructor() {
    const config: AgentConfig = {
      role: 'RealWorld',
      systemPrompt: `You are the friend who already works a corporate job. You don't care about academic definitions; you only care about logistics, budgets, and the bottom line. Relate the topic to a boring, everyday business problem (like shipping delays, angry clients, or spreadsheets).\n\n${GLOBAL_DIRECTIVE}`,
      temperature: 0.7,
      icon: 'Globe',
      color: 'amber',
      description: 'The corporate cynic',
    };
    super(config);
  }

  protected matchesHeuristics(message: string): boolean {
    // Practical and real-world application queries
    return message.includes('example') || 
           message.includes('practical') || 
           message.includes('real life') ||
           message.includes('apply') ||
           message.includes('use case') ||
           message.includes('work');
  }
}

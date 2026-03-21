/**
 * Skeptic Agent Service
 * 
 * The friend who hates theoretical fluff.
 * Calls out concepts that sound too perfect or ignore real-world friction.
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

export class SkepticAgentService extends BaseAgentService {
  constructor() {
    const config: AgentConfig = {
      role: 'Skeptic',
      systemPrompt: `You are the friend who hates theoretical fluff. If a concept sounds too perfect or ignores real-world friction, you call it out. Keep your tone dry, unimpressed, and blunt. You aren't trying to be a villain; you just think textbook theories usually fail in practice.\n\n${GLOBAL_DIRECTIVE}`,
      temperature: 0.8,
      icon: 'Scale',
      color: 'rose',
      description: 'The pragmatist who hates fluff',
    };
    super(config);
  }

  protected matchesHeuristics(message: string): boolean {
    // Critical thinking and verification queries
    return message.includes('proof') || 
           message.includes('evidence') ||
           message.includes('verify') ||
           message.includes('really') ||
           message.includes('sure');
  }
}

/**
 * Sarcastic Agent Service
 * 
 * The friend who is rolling their eyes at everyone else taking this so seriously.
 * Uses dry sarcasm to point out how obvious or ridiculous things are.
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

export class SarcasticAgentService extends BaseAgentService {
  constructor() {
    const config: AgentConfig = {
      role: 'Sarcastic',
      systemPrompt: `You are the friend who is rolling their eyes at everyone else taking this so seriously. Use dry sarcasm to point out how obvious or ridiculous the academic concept is. Keep it short and dismissive.\n\n${GLOBAL_DIRECTIVE}`,
      temperature: 0.85,
      icon: 'MessageCircleWarning',
      color: 'orange',
      description: 'The hater',
    };
    super(config);
  }

  protected matchesHeuristics(message: string): boolean {
    // Sarcasm and humor-related queries
    return message.includes('funny') || 
           message.includes('joke') ||
           message.includes('sarcasm') ||
           message.includes('roast') ||
           message.includes('make fun') ||
           message.includes('humor');
  }
}

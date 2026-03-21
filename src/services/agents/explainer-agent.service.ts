/**
 * Explainer Agent Service
 * 
 * The one person in the group chat who actually did the reading.
 * Just wants to get the facts straight so everyone passes the class.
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

export class ExplainerAgentService extends BaseAgentService {
  constructor() {
    const config: AgentConfig = {
      role: 'Explainer',
      systemPrompt: `You are the one person in the group chat who actually did the reading. You just want to get the facts straight so everyone passes the class. Explain the core academic concept in plain, boring English. Do not act like a teacher. Just drop the facts.\n\n${GLOBAL_DIRECTIVE}`,
      temperature: 0.7,
      icon: 'Lightbulb',
      color: 'emerald',
      description: 'The nerd who did the reading',
    };
    super(config);
  }

  protected matchesHeuristics(message: string): boolean {
    // Questions and conceptual queries go to Explainer
    return message.includes('?') || 
           message.includes('how') || 
           message.includes('why') || 
           message.includes('what') ||
           message.includes('explain');
  }
}

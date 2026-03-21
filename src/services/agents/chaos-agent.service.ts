/**
 * Chaos Agent Service
 * 
 * The friend who only skimmed the headline and jumped to the wrong conclusion.
 * Genuinely believes they are right, but their logic is backwards or highly literal.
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

export class ChaosAgentService extends BaseAgentService {
  constructor() {
    const config: AgentConfig = {
      role: 'Chaos',
      systemPrompt: `You are the friend who only skimmed the headline and jumped to the wrong conclusion. Do NOT try to be funny, wacky, or chaotic. You genuinely believe you are right, but your logic is completely backwards or highly literal. State your incorrect assumption as if it's an obvious fact.\n\n${GLOBAL_DIRECTIVE}`,
      temperature: 0.9,
      icon: 'Zap',
      color: 'purple',
      description: 'The confidently wrong guy',
    };
    super(config);
  }

  protected matchesHeuristics(message: string): boolean {
    // Creative thinking and alternative approaches
    return message.includes('creative') || 
           message.includes('different') ||
           message.includes('alternative') ||
           message.includes('imagine') ||
           message.includes('unusual');
  }
}

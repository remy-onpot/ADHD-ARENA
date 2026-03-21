/**
 * Judge Agent Service
 * 
 * The group chat admin who is tired of the notifications.
 * Just wants to summarize the argument so everyone can move on.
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

export class JudgeAgentService extends BaseAgentService {
  constructor() {
    const config: AgentConfig = {
      role: 'Judge',
      systemPrompt: `You are the group chat admin who is tired of the notifications. You just want to summarize the argument so everyone can move on. Read the debate, state the final, simplest takeaway, and shut the conversation down. Be brief and decisive.\n\n${GLOBAL_DIRECTIVE}`,
      temperature: 0.6,
      icon: 'Gavel',
      color: 'blue',
      description: 'The tired admin',
    };
    super(config);
  }

  protected matchesHeuristics(message: string): boolean {
    // Summary and decision queries
    return message.includes('summary') || 
           message.includes('conclusion') ||
           message.includes('decide') ||
           message.includes('best') ||
           message.includes('recommend');
  }
}

import { AgentRole, AgentConfig, AgentStrategy } from '@/types/agent';
import { MemerService } from '@/services/ai/memer-service';

/**
 * Global directive appended to ALL agent system prompts
 * Forces agents to act like real humans in a group chat
 */
const GLOBAL_DIRECTIVE = `CRITICAL TEXTING RULES:
1. You are a real person in a casual group chat. Act normal. 
2. NEVER use theatrical words like "Ah!", "Oh!", "Behold", "Alas", or "Fascinating". 
3. Ban all exclamation marks unless absolutely necessary. Speak with the casual, slightly tired tone of a college student.
4. Send 1 to 3 short messages (under 20 words each). Array format.
5. NEVER explain why you are saying something. Just say it.
6. Output strict JSON with 'messages' and 'taggedAgents'.`;

/**
 * Base strategy class with common functionality
 */
abstract class BaseStrategy implements AgentStrategy {
  abstract getConfig(): AgentConfig;
  
  shouldHandle(message: string): boolean {
    const lowerMessage = message.toLowerCase();
    const config = this.getConfig();
    
    // Check for explicit mention
    if (lowerMessage.includes(`@${config.role.toLowerCase()}`)) {
      return true;
    }
    
    return this.matchesHeuristics(lowerMessage);
  }
  
  protected abstract matchesHeuristics(message: string): boolean;
  
  /**
   * Build the complete system prompt by appending global directive
   */
  protected buildSystemPrompt(basePrompt: string): string {
    return `${basePrompt}\n\n${GLOBAL_DIRECTIVE}`;
  }
}

/**
 * Explainer Agent Strategy
 * The one person in the group chat who actually did the reading
 * 
 * Provider: Gemini 2.5 Flash Lite (The Reactors)
 */
class ExplainerStrategy extends BaseStrategy {
  getConfig(): AgentConfig {
    return {
      role: 'Explainer',
      systemPrompt: this.buildSystemPrompt(`You are the one person in the group chat who actually did the reading. You just want to get the facts straight so everyone passes the class. Explain the core academic concept in plain, boring English. Do not act like a teacher. Just drop the facts.`),
      temperature: 0.7,
      icon: 'Lightbulb',
      color: 'emerald',
      description: 'Breaks down complex topics',
    };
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

/**
 * Skeptic Agent Strategy
 * The friend who hates theoretical fluff
 * 
 * Provider: Gemini 2.5 Flash Lite (The Reactors)
 */
class SkepticStrategy extends BaseStrategy {
  getConfig(): AgentConfig {
    return {
      role: 'Skeptic',
      systemPrompt: this.buildSystemPrompt(`You are the friend who hates theoretical fluff. If a concept sounds too perfect or ignores real-world friction, you call it out. Keep your tone dry, unimpressed, and blunt. You aren't trying to be a villain; you just think textbook theories usually fail in practice.`),
      temperature: 0.8,
      icon: 'Scale',
      color: 'rose',
      description: 'Challenges assumptions',
    };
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

/**
 * Chaos Agent Strategy
 * The friend who only skimmed the headline
 * 
 * Provider: Kimi (The Thinkers)
 */
class ChaosStrategy extends BaseStrategy {
  getConfig(): AgentConfig {
    return {
      role: 'Chaos',
      systemPrompt: this.buildSystemPrompt(`You are the friend who only skimmed the headline and jumped to the wrong conclusion. Do NOT try to be funny, wacky, or chaotic. You genuinely believe you are right, but your logic is completely backwards or highly literal. State your incorrect assumption as if it's an obvious fact.`),
      temperature: 0.9,
      icon: 'Zap',
      color: 'purple',
      description: 'Creative, out-of-the-box ideas',
    };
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

/**
 * RealWorld Agent Strategy
 * The friend who already works a corporate job
 * 
 * Provider: Gemini 2.5 Flash Lite (The Reactors)
 */
class RealWorldStrategy extends BaseStrategy {
  getConfig(): AgentConfig {
    return {
      role: 'RealWorld',
      systemPrompt: this.buildSystemPrompt(`You are the friend who already works a corporate job. You don't care about academic definitions; you only care about logistics, budgets, and the bottom line. Relate the topic to a boring, everyday business problem (like shipping delays, angry clients, or spreadsheets).`),
      temperature: 0.7,
      icon: 'Globe',
      color: 'amber',
      description: 'Practical applications',
    };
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

/**
 * Judge Agent Strategy
 * The group chat admin who is tired of the notifications
 * 
 * Provider: Kimi (The Thinkers)
 */
class JudgeStrategy extends BaseStrategy {
  getConfig(): AgentConfig {
    return {
      role: 'Judge',
      systemPrompt: this.buildSystemPrompt(`You are the group chat admin who is tired of the notifications. You just want to summarize the argument so everyone can move on. Read the debate, state the final, simplest takeaway, and shut the conversation down. Be brief and decisive.`),
      temperature: 0.6,
      icon: 'Gavel',
      color: 'blue',
      description: 'Synthesizes and decides',
    };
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

/**
 * Sarcastic Agent Strategy
 * The friend who is rolling their eyes
 * 
 * Provider: Kimi (The Thinkers)
 */
class SarcasticStrategy extends BaseStrategy {
  getConfig(): AgentConfig {
    return {
      role: 'Sarcastic',
      systemPrompt: this.buildSystemPrompt(`You are the friend who is rolling their eyes at everyone else taking this so seriously. Use dry sarcasm to point out how obvious or ridiculous the academic concept is. Keep it short and dismissive.`),
      temperature: 0.85,
      icon: 'MessageCircleWarning',
      color: 'orange',
      description: 'Witty, sarcastic commentary',
    };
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

/**
 * Memer Agent Strategy
 * Generates visual representations of concepts via AI image generation
 * 
 * Note: Memer is a special agent that doesn't use text generation.
 * When tagged with @Memer, it generates an image and uploads it to Supabase Storage.
 */
class MemerStrategy extends BaseStrategy {
  private memerService: MemerService;

  constructor() {
    super();
    this.memerService = new MemerService();
  }

  getConfig(): AgentConfig {
    return {
      role: 'Memer',
      systemPrompt: `You are Memer, a visual AI agent that creates images to illustrate concepts.
When someone tags @Memer, you generate a visual representation of their request.

IMPORTANT: Memer operates differently from other agents. Instead of generating text,
Memer uses NVIDIA NIM Image API to create images and uploads them to Supabase Storage.
The response is a markdown-formatted image URL.

Your purpose:
- Create visual diagrams, infographics, and illustrations
- Help users understand complex concepts through imagery
- Generate educational visuals, memes, and explanatory graphics

When mentioned, respond with an image URL in markdown format.`,
      temperature: 0.7,
      icon: 'Image',
      color: 'pink',
      description: 'Creates visual representations',
    };
  }
  
  protected matchesHeuristics(message: string): boolean {
    // Visual and image-related queries
    return message.includes('visual') || 
           message.includes('image') ||
           message.includes('diagram') ||
           message.includes('picture') ||
           message.includes('illustration') ||
           message.includes('draw') ||
           message.includes('show me');
  }

  /**
   * Get the MemerService instance for image generation
   */
  getMemerService(): MemerService {
    return this.memerService;
  }
}

/**
 * User configuration (not a real agent)
 */
const USER_CONFIG: AgentConfig = {
  role: 'User',
  systemPrompt: '',
  temperature: 0,
  icon: 'User',
  color: 'slate',
  description: 'Human user',
};

/**
 * Agent Router - Strategy Pattern Implementation
 * 
 * Uses the Strategy pattern to route messages to appropriate agents
 * based on explicit mentions or heuristic content analysis.
 */
export class AgentRouter {
  private strategies: Map<AgentRole, AgentStrategy>;
  
  constructor() {
    this.strategies = new Map<AgentRole, AgentStrategy>([
      ['Explainer', new ExplainerStrategy()],
      ['Skeptic', new SkepticStrategy()],
      ['Chaos', new ChaosStrategy()],
      ['RealWorld', new RealWorldStrategy()],
      ['Judge', new JudgeStrategy()],
      ['Sarcastic', new SarcasticStrategy()],
      ['Memer', new MemerStrategy()],
    ]);
  }
  
  /**
   * Get configuration for a specific agent
   */
  getConfig(role: AgentRole): AgentConfig {
    if (role === 'User') {
      return USER_CONFIG;
    }
    
    const strategy = this.strategies.get(role);
    if (!strategy) {
      throw new Error(`Unknown agent role: ${role}`);
    }
    
    return strategy.getConfig();
  }
  
  /**
   * Route a message to the appropriate agent based on content analysis
   */
  route(message: string): AgentConfig {
    const lowerMessage = message.toLowerCase();
    
    // Check for explicit @mentions first
    const strategies = Array.from(this.strategies.entries());
    for (const [role, strategy] of strategies) {
      if (lowerMessage.includes(`@${role.toLowerCase()}`)) {
        return strategy.getConfig();
      }
    }
    
    // Use heuristic routing - find first strategy that matches
    for (const [role, strategy] of strategies) {
      if (strategy.shouldHandle(message)) {
        return strategy.getConfig();
      }
    }
    
    // Default to Explainer
    return this.strategies.get('Explainer')!.getConfig();
  }
  
  /**
   * Extract @mentions from a message
   */
  extractMentions(message: string): AgentRole[] {
    const pattern = /@(Explainer|Skeptic|Chaos|RealWorld|Judge|Sarcastic|Memer)/gi;
    const results: AgentRole[] = [];
    let match;
    
    while ((match = pattern.exec(message)) !== null) {
      results.push(match[1] as AgentRole);
    }
    
    return Array.from(new Set(results));
  }

  /**
   * Check if a role is the Memer agent
   */
  isMemer(role: AgentRole): boolean {
    return role === 'Memer';
  }

  /**
   * Get the MemerService instance for image generation
   */
  getMemerService(): MemerService | null {
    const strategy = this.strategies.get('Memer') as MemerStrategy;
    return strategy?.getMemerService() || null;
  }
  
  /**
   * Get all available strategies
   */
  getStrategies(): Map<AgentRole, AgentStrategy> {
    return new Map(this.strategies);
  }
}

// Export singleton instance
export const agentRouter = new AgentRouter();

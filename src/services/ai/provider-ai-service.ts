/**
 * Provider-Aware AI Service
 * 
 * Routes agents to their assigned providers based on the architecture:
 * 
 * The Reactors (Gemini 2.5 Flash Lite):
 *   - @Explainer: Quick, clear explanations
 *   - @Skeptic: Fast critical questioning
 *   - @RealWorld: Rapid real-world connections
 * 
 * The Thinkers (Kimi):
 *   - @Judge: Deep synthesis and balanced assessment
 *   - @Chaos: Creative, out-of-the-box thinking
 * 
 * The Visual Guy (NVIDIA NIM):
 *   - @Memer: Image generation (handled separately in MemerService)
 */

import { AgentConfig, AgentRole } from '@/types/agent';
import { AIServiceError } from '@/utils/errors/AppError';
import { AIResponse } from '@/utils/validators/chat-schema';

export interface GenerateOptions {
  temperature?: number;
  maxTokens?: number;
}

export interface GenerateResult {
  content: string[]; // Array of short messages (changed from single string)
  taggedAgents: string[];
  tokensUsed: number;
  finishReason: string;
  latencyMs: number;
  provider: string;
  model: string;
}

/**
 * Provider configuration
 */
interface ProviderConfig {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  defaultTemperature: number;
}

/**
 * Provider-aware AI Service
 */
export class ProviderAIService {
  private providers: Map<string, ProviderConfig>;
  private agentProviderMap: Map<AgentRole, string>;

  constructor() {
    // Initialize providers
    this.providers = new Map<string, ProviderConfig>([
      ['gemini', {
        name: 'Gemini',
        apiKey: process.env.GEMINI_API_KEY_1 || process.env.GEMINI_API_KEY_2 || '',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite',
        defaultTemperature: 0.7,
      }],
      ['kimi', {
        name: 'Kimi',
        apiKey: process.env.KIMI_API_KEY_1 || process.env.KIMI_API_KEY_2 || '',
        baseUrl: process.env.KIMI_BASE_URL || 'https://api.moonshot.cn/v1',
        model: process.env.KIMI_MODEL || 'moonshot-v1-8k',
        defaultTemperature: 0.8,
      }],
    ]);

    // Map agents to their providers
    // All agents use Gemini 2.5 Flash Lite for now
    this.agentProviderMap = new Map<AgentRole, string>([
      ['Explainer', 'gemini'],
      ['Skeptic', 'gemini'],
      ['RealWorld', 'gemini'],
      ['Judge', 'gemini'],
      ['Chaos', 'gemini'],
      ['Sarcastic', 'gemini'],
    ]);

    // Validate configurations
    this.validateConfigs();
  }

  /**
   * Validate that all required API keys are configured
   */
  private validateConfigs(): void {
    const geminiConfig = this.providers.get('gemini');
    const kimiConfig = this.providers.get('kimi');

    if (!geminiConfig?.apiKey) {
      console.warn('[ProviderAIService] GEMINI_API_KEY not configured. Gemini-dependent agents will fail.');
    }

    if (!kimiConfig?.apiKey) {
      console.warn('[ProviderAIService] KIMI_API_KEY not configured. Kimi-dependent agents will fail.');
    }
  }

  /**
   * Generate a response using the appropriate provider for the agent
   */
  async generateResponse(
    config: AgentConfig,
    userMessage: string,
    context: string,
    options: GenerateOptions = {}
  ): Promise<GenerateResult> {
    const startTime = Date.now();
    const providerName = this.agentProviderMap.get(config.role);

    if (!providerName) {
      throw new AIServiceError(`No provider configured for agent: ${config.role}`);
    }

    const provider = this.providers.get(providerName);
    if (!provider || !provider.apiKey) {
      throw new AIServiceError(`Provider ${providerName} is not configured`);
    }

    try {
      const systemPrompt = this.buildSystemPrompt(config, context);
      
      // Route to appropriate provider
      if (providerName === 'gemini') {
        return await this.callGemini(provider, systemPrompt, userMessage, config, options, startTime);
      } else if (providerName === 'kimi') {
        return await this.callKimi(provider, systemPrompt, userMessage, config, options, startTime);
      } else {
        throw new AIServiceError(`Unknown provider: ${providerName}`);
      }
    } catch (error) {
      console.error(`[ProviderAIService] Error generating response for ${config.role}:`, error);
      throw new AIServiceError(
        error instanceof Error ? error.message : 'Unknown AI service error',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Call Gemini API (Google Generative Language API)
   */
  private async callGemini(
    provider: ProviderConfig,
    systemPrompt: string,
    userMessage: string,
    config: AgentConfig,
    options: GenerateOptions,
    startTime: number
  ): Promise<GenerateResult> {
    const url = `${provider.baseUrl}/models/${provider.model}:generateContent?key=${provider.apiKey}`;

    // Combine system prompt and user message for Gemini
    const combinedPrompt = `${systemPrompt}\n\nUser message: ${userMessage}\n\nRespond with valid JSON only.`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: combinedPrompt }],
          },
        ],
        generationConfig: {
          temperature: options.temperature ?? config.temperature ?? provider.defaultTemperature,
          maxOutputTokens: options.maxTokens ?? 1000,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new AIServiceError(`Gemini API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const rawContent = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    
    // Parse JSON response
    const parsedResponse = this.parseAIResponse(rawContent);
    
    // Gemini doesn't return token counts in the same way, so we estimate
    const tokensUsed = this.estimateTokens(combinedPrompt + rawContent);

    return {
      content: parsedResponse.messages,
      taggedAgents: parsedResponse.taggedAgents,
      tokensUsed,
      finishReason: data.candidates?.[0]?.finishReason || 'unknown',
      latencyMs: Date.now() - startTime,
      provider: 'gemini',
      model: provider.model,
    };
  }

  /**
   * Call Kimi API (Moonshot AI - OpenAI compatible)
   */
  private async callKimi(
    provider: ProviderConfig,
    systemPrompt: string,
    userMessage: string,
    config: AgentConfig,
    options: GenerateOptions,
    startTime: number
  ): Promise<GenerateResult> {
    const url = `${provider.baseUrl}/chat/completions`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: options.temperature ?? config.temperature ?? provider.defaultTemperature,
        max_tokens: options.maxTokens ?? 1000,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new AIServiceError(`Kimi API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content || '';
    
    // Parse JSON response
    const parsedResponse = this.parseAIResponse(rawContent);
    const tokensUsed = data.usage?.total_tokens || this.estimateTokens(systemPrompt + userMessage + rawContent);

    return {
      content: parsedResponse.messages,
      taggedAgents: parsedResponse.taggedAgents,
      tokensUsed,
      finishReason: data.choices?.[0]?.finish_reason || 'unknown',
      latencyMs: Date.now() - startTime,
      provider: 'kimi',
      model: provider.model,
    };
  }

  /**
   * Parse AI JSON response into structured format
   */
  private parseAIResponse(rawContent: string): AIResponse {
    try {
      // Try to parse as JSON
      const parsed = JSON.parse(rawContent.trim());
      
      // Validate structure
      if (!Array.isArray(parsed.messages)) {
        console.warn('[ProviderAIService] AI response missing messages array, wrapping content');
        // Fallback: treat entire response as single message
        return {
          messages: [rawContent.replace(/\{[^}]*\}/g, '').trim() || '...'],
          taggedAgents: parsed.taggedAgents || [],
        };
      }

      return {
        messages: parsed.messages.map((m: unknown) => String(m)),
        taggedAgents: Array.isArray(parsed.taggedAgents) 
          ? parsed.taggedAgents.map((t: unknown) => String(t))
          : [],
      };
    } catch (error) {
      console.warn('[ProviderAIService] Failed to parse AI response as JSON, using fallback');
      // Fallback: wrap raw content as single message
      return {
        messages: [rawContent.trim() || '...'],
        taggedAgents: [],
      };
    }
  }

  /**
   * Build system prompt with context and mention instructions
   */
  private buildSystemPrompt(config: AgentConfig, context: string): string {
    const basePrompt = config.systemPrompt;

    const contextSection = context
      ? `\n\nCONVERSATION CONTEXT (recent messages):\n${context}\n\nRespond to the latest message in context of the conversation above.`
      : '';

    const jsonInstructions = `\n\nIMPORTANT: Your response MUST be valid JSON with this exact structure:
{
  "messages": ["message 1", "message 2", "message 3"],
  "taggedAgents": ["@AgentName"]
}

Use @AgentName format in taggedAgents array if you want another agent to respond.`;

    return `${basePrompt}${contextSection}${jsonInstructions}`;
  }

  /**
   * Rough token estimation
   */
  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Get provider info for an agent
   */
  getProviderForAgent(role: AgentRole): string | null {
    return this.agentProviderMap.get(role) || null;
  }

  /**
   * Get all provider assignments
   */
  getProviderAssignments(): Record<string, AgentRole[]> {
    const assignments: Record<string, AgentRole[]> = {
      gemini: [],
      kimi: [],
    };

    const entries = Array.from(this.agentProviderMap.entries());
    for (const [agent, provider] of entries) {
      if (!assignments[provider]) {
        assignments[provider] = [];
      }
      assignments[provider].push(agent);
    }

    return assignments;
  }
}

// Export singleton instance
export const providerAIService = new ProviderAIService();

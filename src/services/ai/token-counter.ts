/**
 * Token Counter Service
 * 
 * Provides token counting and estimation for OpenAI API usage.
 * Uses a rough heuristic for estimation when exact counts aren't available.
 */

export interface TokenCount {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export class TokenCounter {
  // Average characters per token for general text (approximation)
  private readonly CHARS_PER_TOKEN = 4;
  
  // Token overhead for different message types
  private readonly MESSAGE_OVERHEAD = 4; // Tokens per message in chat format
  
  /**
   * Estimate token count from text
   * 
   * Uses a simple heuristic: ~4 characters per token on average.
   * This is a rough estimate and actual token counts may vary.
   */
  estimate(text: string): number {
    if (!text || text.length === 0) {
      return 0;
    }
    
    // Rough estimation: ~4 characters per token
    return Math.ceil(text.length / this.CHARS_PER_TOKEN);
  }
  
  /**
   * Estimate tokens for a chat message
   * 
   * Includes overhead for the message structure
   */
  estimateMessage(role: string, content: string): number {
    const contentTokens = this.estimate(content);
    const roleTokens = this.estimate(role);
    return contentTokens + roleTokens + this.MESSAGE_OVERHEAD;
  }
  
  /**
   * Estimate tokens for a complete chat completion request
   */
  estimateRequest(
    systemPrompt: string,
    userMessage: string,
    contextMessages: Array<{ role: string; content: string }> = []
  ): number {
    let total = 0;
    
    // System prompt
    total += this.estimateMessage('system', systemPrompt);
    
    // Context messages
    for (const msg of contextMessages) {
      total += this.estimateMessage(msg.role, msg.content);
    }
    
    // User message
    total += this.estimateMessage('user', userMessage);
    
    return total;
  }
  
  /**
   * Calculate actual token usage from OpenAI API response
   */
  calculateFromUsage(usage: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  }): TokenCount {
    return {
      promptTokens: usage.prompt_tokens || 0,
      completionTokens: usage.completion_tokens || 0,
      totalTokens: usage.total_tokens || 
        (usage.prompt_tokens || 0) + (usage.completion_tokens || 0),
    };
  }
  
  /**
   * Format token count for display
   */
  format(count: number): string {
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}k`;
    }
    return count.toString();
  }
  
  /**
   * Check if token count exceeds a threshold
   */
  exceedsLimit(count: number, limit: number): boolean {
    return count > limit;
  }
  
  /**
   * Get a warning message if tokens are approaching limit
   */
  getLimitWarning(currentTokens: number, maxTokens: number): string | null {
    const ratio = currentTokens / maxTokens;
    
    if (ratio >= 1) {
      return `Token limit exceeded (${currentTokens}/${maxTokens})`;
    }
    
    if (ratio >= 0.9) {
      return `Approaching token limit (${currentTokens}/${maxTokens})`;
    }
    
    if (ratio >= 0.75) {
      return `Token usage is high (${currentTokens}/${maxTokens})`;
    }
    
    return null;
  }
}

// Export singleton instance
export const tokenCounter = new TokenCounter();

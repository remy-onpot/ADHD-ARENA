/**
 * Memer Service - Image Generation Agent
 * 
 * This service handles:
 * 1. Converting user context into optimized image prompts
 * 2. Generating images via NVIDIA NIM Image API (FLUX.1)
 * 3. Uploading images to Supabase Storage
 * 4. Returning markdown-formatted image URLs
 * 
 * Architecture Decision:
 * - We do NOT save raw Base64 image data to the raw_debates table
 * - Images are uploaded to Supabase Storage (arena-media bucket)
 * - Only the public URL (as markdown) is stored in the database
 */

import { AIServiceError } from '@/utils/errors/AppError';
import { createAdminClient } from '@/utils/supabase/server';

export interface ImageGenerationResult {
  markdownContent: string;
  imageUrl: string;
  promptUsed: string;
  processingTimeMs: number;
}

export interface MemerOptions {
  width?: number;
  height?: number;
  seed?: number;
  steps?: number;
}

/**
 * Memer Service for generating visual representations of concepts
 * 
 * Provider Assignment:
 * - Prompt Optimization: Gemini 2.5 Flash Lite (The Reactors)
 * - Image Generation: NVIDIA NIM FLUX.1 (The Visual Guy)
 * - Storage: Supabase Storage
 */
export class MemerService {
  private readonly nvidiaApiKey: string;
  private readonly nvidiaUrl: string;
  private readonly supabaseBucket: string;

  constructor() {
    this.nvidiaApiKey = process.env.NVIDIA_FLUX_API_KEY_1 || process.env.NVIDIA_API_KEY || '';
    this.nvidiaUrl = process.env.NVIDIA_FLUX_URL || 'https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-dev';
    this.supabaseBucket = process.env.SUPABASE_MEDIA_BUCKET || 'arena-media';

    if (!this.nvidiaApiKey) {
      throw new AIServiceError('NVIDIA_FLUX_API_KEY_1 or NVIDIA_API_KEY is not configured');
    }
  }

  /**
   * Generate a visual representation of the given context
   * 
   * Workflow:
   * 1. Use a fast text model to optimize the prompt
   * 2. Generate image via NVIDIA NIM API
   * 3. Upload to Supabase Storage
   * 4. Return markdown with public URL
   */
  async generateVisual(
    context: string,
    options: MemerOptions = {}
  ): Promise<ImageGenerationResult> {
    const startTime = Date.now();

    try {
      // Step 1: Generate optimized image prompt from context
      console.log('[MemerService] Generating optimized prompt from context...');
      const optimizedPrompt = await this.generateOptimizedPrompt(context);

      // Step 2: Generate image via NVIDIA NIM
      console.log('[MemerService] Generating image via NVIDIA NIM...');
      const base64Image = await this.generateImageWithNvidia(optimizedPrompt, options);

      // Step 3: Upload to Supabase Storage
      console.log('[MemerService] Uploading to Supabase Storage...');
      const imageUrl = await this.uploadToSupabase(base64Image, optimizedPrompt);

      // Step 4: Build markdown response
      const markdownContent = this.buildMarkdownResponse(imageUrl, context);

      const processingTimeMs = Date.now() - startTime;

      console.log(`[MemerService] Visual generated in ${processingTimeMs}ms`);

      return {
        markdownContent,
        imageUrl,
        promptUsed: optimizedPrompt,
        processingTimeMs,
      };
    } catch (error) {
      console.error('[MemerService] Error generating visual:', error);
      throw new AIServiceError(
        error instanceof Error ? error.message : 'Unknown error in Memer service',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Use a fast text model to generate an optimized image prompt
   */
  private async generateOptimizedPrompt(context: string): Promise<string> {
    const promptTemplate = `You are an expert at creating detailed, effective prompts for AI image generation.

Your task is to convert a user's request into a highly optimized image prompt that will produce clear, educational, and visually engaging images.

Guidelines for the optimized prompt:
- Be specific and descriptive
- Include visual style cues (e.g., "diagram", "infographic", "illustration", "3D render")
- Mention lighting, composition, and clarity
- Keep it under 200 words
- Focus on educational clarity
- Avoid text-heavy images (AI struggles with legible text)

User's request: "${context}"

Provide ONLY the optimized image prompt, nothing else:`;

    // Use the primary AI provider for prompt optimization
    const response = await this.callTextModel(promptTemplate);
    return response.trim();
  }

  /**
   * Call Gemini Flash Lite for prompt optimization
   * 
   * The Reactors (Gemini 2.5 Flash Lite) handle quick, responsive tasks like
   * prompt optimization for the Memer agent.
   */
  private async callTextModel(prompt: string): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY_1 || process.env.GEMINI_API_KEY_2;
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';

    if (!apiKey) {
      throw new AIServiceError('GEMINI_API_KEY is not configured for prompt optimization');
    }

    // Gemini API uses a different endpoint structure
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 300,
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new AIServiceError(`Gemini API error: ${error}`);
    }

    const data = await response.json();
    
    // Gemini response structure: data.candidates[0].content.parts[0].text
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) {
      throw new AIServiceError('No content returned from Gemini API');
    }
    
    return content;
  }

  /**
   * Generate image using NVIDIA NIM FLUX.1 API
   */
  private async generateImageWithNvidia(
    prompt: string,
    options: MemerOptions
  ): Promise<string> {
    const payload = {
      prompt,
      width: options.width || 1024,
      height: options.height || 1024,
      seed: options.seed || Math.floor(Math.random() * 1000000),
      steps: options.steps || 30,
    };

    const response = await fetch(this.nvidiaUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.nvidiaApiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new AIServiceError(`NVIDIA NIM API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();

    // NVIDIA NIM returns base64 image in different formats depending on the API version
    // Handle both formats: { image: "base64..." } or { images: ["base64..."] }
    const base64Image = data.image || (data.images && data.images[0]);

    if (!base64Image) {
      throw new AIServiceError('No image data returned from NVIDIA NIM API');
    }

    return base64Image;
  }

  /**
   * Upload Base64 image to Supabase Storage
   */
  private async uploadToSupabase(
    base64Image: string,
    prompt: string
  ): Promise<string> {
    const supabase = createAdminClient();

    // Generate unique filename
    const timestamp = Date.now();
    const hash = this.simpleHash(prompt).substring(0, 8);
    const filename = `memer-${timestamp}-${hash}.png`;

    // Convert base64 to Buffer
    // Remove data URL prefix if present (e.g., "data:image/png;base64,")
    const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from(this.supabaseBucket)
      .upload(filename, buffer, {
        contentType: 'image/png',
        upsert: false,
      });

    if (error) {
      throw new AIServiceError(`Supabase Storage upload error: ${error.message}`);
    }

    // Get public URL
    const { data: publicUrlData } = supabase.storage
      .from(this.supabaseBucket)
      .getPublicUrl(filename);

    if (!publicUrlData?.publicUrl) {
      throw new AIServiceError('Failed to get public URL from Supabase Storage');
    }

    return publicUrlData.publicUrl;
  }

  /**
   * Build markdown response with image URL
   */
  private buildMarkdownResponse(imageUrl: string, context: string): string {
    return `Here's a visual representation of your request:

![Generated Visual - ${this.escapeMarkdown(context.substring(0, 50))}](${imageUrl})

*Visual generated by Memer based on: "${context.substring(0, 100)}${context.length > 100 ? '...' : ''}"*`;
  }

  /**
   * Simple hash function for generating unique filenames
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Escape special markdown characters
   */
  private escapeMarkdown(text: string): string {
    return text
      .replace(/\[/g, '\\[')
      .replace(/\]/g, '\\]')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/"/g, '\\"');
  }
}

// No additional imports needed

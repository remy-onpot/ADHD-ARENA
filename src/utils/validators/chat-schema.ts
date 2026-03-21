import { z } from 'zod';
import { AgentRole } from '@/types/agent';

/**
 * Zod validation schemas for chat API
 */

export const AgentRoleSchema = z.enum([
  'Explainer',
  'Skeptic', 
  'Chaos',
  'RealWorld',
  'Judge',
  'User',
]);

export const ChatMessageSchema = z.object({
  message: z
    .string()
    .min(1, 'Message cannot be empty')
    .max(4000, 'Message too long (max 4000 characters)'),
  sessionId: z
    .string()
    .min(1)
    .default('default-session'),
  taggedAgents: z
    .array(AgentRoleSchema)
    .optional()
    .default([]),
  maxTurns: z
    .number()
    .min(1)
    .max(20)
    .optional()
    .default(10),
});

/**
 * Schema for AI response - now returns an array of short messages
 */
export const AIResponseSchema = z.object({
  messages: z.array(z.string()).min(1).max(5),
  taggedAgents: z.array(z.string()),
});

export const ChatResponseSchema = z.object({
  success: z.boolean(),
  data: z.object({
    events: z.array(z.any()),
    summary: z.object({
      totalTurns: z.number(),
      agentsInvolved: z.array(z.string()),
      completed: z.boolean(),
    }),
  }).optional(),
  error: z.string().optional(),
  code: z.string().optional(),
});

export type ChatMessageInput = z.infer<typeof ChatMessageSchema>;
export type ChatResponseOutput = z.infer<typeof ChatResponseSchema>;
export type AIResponse = z.infer<typeof AIResponseSchema>;

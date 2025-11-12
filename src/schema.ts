import { z } from 'zod';

// Message roles match OpenAI/Workers AI format
export const Msg = z.object({
  role: z.enum(['system', 'user', 'assistant']),
  content: z.string(),
  ts: z.number().optional(),
});

export const ChatRequest = z.object({
  sessionId: z.string().min(6),
  persona: z.string().min(1),
  message: z.string().min(1).max(2000),
  stream: z.boolean().default(true),
});

export const InitRequest = z.object({
  sessionId: z.string().min(6),
  persona: z.string().min(1),
});

export const ResetRequest = z.object({
  sessionId: z.string().min(6),
});

export const ChatHistory = z.object({
  persona: z.string(),
  system: z.string(), // frozen system prompt for this persona
  messages: z.array(Msg), // user/assistant history (no system)
  createdAt: z.string(),
  updatedAt: z.string(),
});

// API Response types
export const ApiResponse = z.object({
  success: z.boolean(),
  data: z.any().optional(),
  error: z.string().optional(),
});

// Exports
export type TMsg = z.infer<typeof Msg>;
export type TChatRequest = z.infer<typeof ChatRequest>;
export type TInitRequest = z.infer<typeof InitRequest>;
export type TResetRequest = z.infer<typeof ResetRequest>;
export type THistory = z.infer<typeof ChatHistory>;
export type TApiResponse = z.infer<typeof ApiResponse>;


/**
 * Workers AI wrapper for Llama 3.3 chat completions
 */

import { TMsg } from './schema';
import { truncateHistory } from './utils';

export interface Env {
  AI: Ai;
}

export interface ChatCompleteOptions {
  system: string;
  messages: TMsg[];
  stream?: boolean;
  maxTokens?: number;
}

export interface ChatCompleteResult {
  response?: string;
  stream?: ReadableStream;
}

/**
 * Call Workers AI for chat completion with Llama 3.3
 */
export async function chatComplete(
  ai: Ai,
  options: ChatCompleteOptions
): Promise<ChatCompleteResult> {
  const { system, messages, stream = false, maxTokens = 1024 } = options;

  // Truncate history to avoid token limits
  const truncated = truncateHistory(messages, 20);

  // Build messages array with system prompt first
  const fullMessages = [
    { role: 'system', content: system },
    ...truncated,
  ];

  try {
    if (stream) {
      // Streaming response
      const response = await ai.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: fullMessages,
        stream: true,
        max_tokens: maxTokens,
      });

      // Workers AI returns a ReadableStream for streaming
      // We need to extract text tokens from the stream
      return { stream: response as ReadableStream };
    } else {
      // Non-streaming response
      const response = await ai.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
        messages: fullMessages,
        stream: false,
        max_tokens: maxTokens,
      });

      const result = response as { response?: string };
      return { response: result.response || '' };
    }
  } catch (error) {
    console.error('AI chat error:', error);
    throw new Error(`AI request failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Transform Workers AI stream into text-only stream
 * Workers AI streams return objects with 'response' field
 */
export function transformAIStream(aiStream: ReadableStream): ReadableStream {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      const reader = aiStream.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          // Workers AI streams chunks as Uint8Array
          // Parse the chunk to extract text
          const chunk = decoder.decode(value, { stream: true });
          
          // Try to parse as JSON (Workers AI format)
          try {
            const lines = chunk.split('\n').filter((line) => line.trim());
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data === '[DONE]') continue;
                
                const parsed = JSON.parse(data);
                if (parsed.response) {
                  controller.enqueue(encoder.encode(parsed.response));
                }
              }
            }
          } catch {
            // If not JSON, treat as plain text
            controller.enqueue(value);
          }
        }
      } catch (error) {
        controller.error(error);
      } finally {
        reader.releaseLock();
        controller.close();
      }
    },
  });
}


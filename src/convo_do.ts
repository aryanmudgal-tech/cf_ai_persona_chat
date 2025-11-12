/**
 * Durable Object for conversation state management
 * Each session gets its own DO instance
 */

import { TMsg, THistory, ChatHistory } from './schema';
import { getPersona } from './personas';
import { nowISO, jsonResponse, errorResponse, parseJsonBody } from './utils';
import { chatComplete, transformAIStream } from './ai';
import { createSSEStream, writeEvent } from './streaming';

export interface Env {
  AI: Ai;
  CONVO_DO: DurableObjectNamespace;
}

export class ConversationDO implements DurableObject {
  private state: DurableObjectState;
  private env: Env;
  private history: THistory | null = null;
  private initialized = false;
  private rateLimitCounter = 0;
  private rateLimitWindow = Date.now();

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
  }

  /**
   * Load history from storage
   */
  private async loadHistory(): Promise<void> {
    if (this.initialized) return;

    const stored = await this.state.storage.get<THistory>('history');
    if (stored) {
      this.history = stored;
    }
    this.initialized = true;
  }

  /**
   * Save history to storage
   */
  private async saveHistory(): Promise<void> {
    if (this.history) {
      this.history.updatedAt = nowISO();
      await this.state.storage.put('history', this.history);
    }
  }

  /**
   * Check rate limit (simple per-minute counter)
   */
  private checkRateLimit(): boolean {
    const now = Date.now();
    const oneMinute = 60 * 1000;

    // Reset counter if window expired
    if (now - this.rateLimitWindow > oneMinute) {
      this.rateLimitCounter = 0;
      this.rateLimitWindow = now;
    }

    // Allow up to 20 requests per minute
    if (this.rateLimitCounter >= 20) {
      return false;
    }

    this.rateLimitCounter++;
    return true;
  }

  /**
   * Handle incoming requests to the DO
   */
  async fetch(request: Request): Promise<Response> {
    await this.loadHistory();

    const url = new URL(request.url);
    const path = url.pathname;

    // Route handlers
    if (path === '/do/init' && request.method === 'POST') {
      return this.handleInit(request);
    }

    if (path === '/do/send' && request.method === 'POST') {
      return this.handleSend(request);
    }

    if (path === '/do/history' && request.method === 'GET') {
      return this.handleGetHistory(request);
    }

    if (path === '/do/reset' && request.method === 'POST') {
      return this.handleReset(request);
    }

    return errorResponse('Not found', 404);
  }

  /**
   * Initialize conversation with a persona
   */
  private async handleInit(request: Request): Promise<Response> {
    const body = await parseJsonBody<{ persona: string }>(request);
    if (!body || !body.persona) {
      return errorResponse('Missing persona');
    }

    const persona = getPersona(body.persona);
    if (!persona) {
      return errorResponse('Invalid persona');
    }

    // If already initialized with a different persona, return error
    if (this.history && this.history.persona !== body.persona) {
      return errorResponse('Session already initialized with different persona');
    }

    // Initialize new history
    if (!this.history) {
      this.history = {
        persona: persona.id,
        system: persona.systemPrompt,
        messages: [],
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };
      await this.saveHistory();
    }

    return jsonResponse({
      success: true,
      data: {
        persona: this.history.persona,
        displayName: persona.displayName,
        yearLimit: persona.yearLimit,
      },
    });
  }

  /**
   * Send a message and get AI response
   */
  private async handleSend(request: Request): Promise<Response> {
    if (!this.history) {
      return errorResponse('Session not initialized');
    }

    // Rate limiting
    if (!this.checkRateLimit()) {
      return errorResponse('Rate limit exceeded, please wait', 429);
    }

    const body = await parseJsonBody<{ message: string; stream?: boolean }>(request);
    if (!body || !body.message) {
      return errorResponse('Missing message');
    }

    const userMessage = body.message.trim();
    if (!userMessage) {
      return errorResponse('Empty message');
    }

    // Add user message to history
    const userMsg: TMsg = {
      role: 'user',
      content: userMessage,
      ts: Date.now(),
    };
    this.history.messages.push(userMsg);

    const stream = body.stream !== false; // default true

    try {
      if (stream) {
        // Streaming response
        return createSSEStream(async (controller) => {
          try {
            const result = await chatComplete(this.env.AI, {
              system: this.history!.system,
              messages: this.history!.messages,
              stream: true,
            });

            if (!result.stream) {
              throw new Error('Expected stream from AI');
            }

            // Transform and collect assistant response
            let fullResponse = '';
            const reader = result.stream.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              // Decode chunk from Workers AI
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n');
              buffer = lines.pop() || '';

              for (const line of lines) {
                if (line.startsWith('data: ')) {
                  const data = line.slice(6).trim();
                  if (!data || data === '[DONE]') continue;

                  try {
                    const parsed = JSON.parse(data);
                    if (parsed.response) {
                      const token = parsed.response;
                      fullResponse += token;

                      // Send token to client
                      writeEvent(controller, {
                        event: 'token',
                        data: JSON.stringify({ token }),
                      });
                    }
                  } catch (e) {
                    // Skip invalid JSON
                    console.error('Parse error:', e);
                  }
                }
              }
            }

            // Add assistant response to history
            const assistantMsg: TMsg = {
              role: 'assistant',
              content: fullResponse,
              ts: Date.now(),
            };
            this.history!.messages.push(assistantMsg);
            await this.saveHistory();

            // Send done event
            writeEvent(controller, {
              event: 'done',
              data: JSON.stringify({ messageCount: this.history!.messages.length }),
            });
          } catch (error) {
            writeEvent(controller, {
              event: 'error',
              data: JSON.stringify({
                error: error instanceof Error ? error.message : 'Unknown error',
              }),
            });
            throw error;
          }
        });
      } else {
        // Non-streaming response
        const result = await chatComplete(this.env.AI, {
          system: this.history.system,
          messages: this.history.messages,
          stream: false,
        });

        const assistantMsg: TMsg = {
          role: 'assistant',
          content: result.response || '',
          ts: Date.now(),
        };
        this.history.messages.push(assistantMsg);
        await this.saveHistory();

        return jsonResponse({
          success: true,
          data: {
            response: result.response,
            messageCount: this.history.messages.length,
          },
        });
      }
    } catch (error) {
      console.error('Send error:', error);
      // Remove the user message we added since request failed
      this.history.messages.pop();
      return errorResponse(
        `Failed to get AI response: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get conversation history
   */
  private async handleGetHistory(_request: Request): Response {
    if (!this.history) {
      return jsonResponse({
        success: true,
        data: null,
      });
    }

    const persona = getPersona(this.history.persona);

    return jsonResponse({
      success: true,
      data: {
        persona: this.history.persona,
        displayName: persona?.displayName || this.history.persona,
        messages: this.history.messages,
        createdAt: this.history.createdAt,
        updatedAt: this.history.updatedAt,
      },
    });
  }

  /**
   * Reset conversation (clear messages but keep persona)
   */
  private async handleReset(_request: Request): Response {
    if (!this.history) {
      return errorResponse('Session not initialized');
    }

    this.history.messages = [];
    this.history.updatedAt = nowISO();
    await this.saveHistory();

    return jsonResponse({
      success: true,
      data: { cleared: true },
    });
  }
}


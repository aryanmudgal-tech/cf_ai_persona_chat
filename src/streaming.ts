/**
 * Streaming helpers for Server-Sent Events (SSE)
 */

export interface SSEMessage {
  event?: string;
  data: string;
  id?: string;
}

/**
 * Get headers for SSE response
 */
export function sseHeaders(): Record<string, string> {
  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, DELETE',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Expose-Headers': '*',
  };
}

/**
 * Format an SSE message
 */
export function formatSSE(message: SSEMessage): string {
  let formatted = '';
  if (message.event) {
    formatted += `event: ${message.event}\n`;
  }
  if (message.id) {
    formatted += `id: ${message.id}\n`;
  }
  formatted += `data: ${message.data}\n\n`;
  return formatted;
}

/**
 * Write an SSE event to a stream controller
 */
export function writeEvent(controller: ReadableStreamDefaultController, message: SSEMessage): void {
  const encoder = new TextEncoder();
  controller.enqueue(encoder.encode(formatSSE(message)));
}

/**
 * Stream LLM tokens to SSE format
 * Converts AI stream chunks into SSE messages
 */
export async function streamLLMToSSE(
  llmStream: ReadableStream,
  controller: ReadableStreamDefaultController
): Promise<void> {
  const reader = llmStream.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        writeEvent(controller, { event: 'done', data: '' });
        break;
      }

      // Decode the chunk
      const chunk = decoder.decode(value, { stream: true });
      
      // Send token as SSE
      writeEvent(controller, {
        event: 'token',
        data: JSON.stringify({ token: chunk }),
      });
    }
  } catch (error) {
    writeEvent(controller, {
      event: 'error',
      data: JSON.stringify({ error: error instanceof Error ? error.message : 'Stream error' }),
    });
  } finally {
    reader.releaseLock();
  }
}

/**
 * Create an SSE response stream
 */
export function createSSEStream(
  streamFn: (controller: ReadableStreamDefaultController) => Promise<void>
): Response {
  const stream = new ReadableStream({
    async start(controller) {
      try {
        await streamFn(controller);
      } catch (error) {
        writeEvent(controller, {
          event: 'error',
          data: JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: sseHeaders(),
  });
}

/**
 * Send a simple SSE message
 */
export function sendSSEMessage(event: string, data: any): string {
  return formatSSE({ event, data: JSON.stringify(data) });
}


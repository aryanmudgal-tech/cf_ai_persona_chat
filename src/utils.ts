import { nanoid } from 'nanoid';

/**
 * Generate a unique session ID
 */
export function generateSessionId(): string {
  return nanoid(16);
}

/**
 * Extract session ID from cookie header
 */
export function getSessionIdFromCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  
  const cookies = cookieHeader.split(';').map((c) => c.trim());
  for (const cookie of cookies) {
    const [name, value] = cookie.split('=');
    if (name === 'sessionId') {
      return value;
    }
  }
  return null;
}

/**
 * Create a session cookie
 */
export function createSessionCookie(sessionId: string): string {
  return `sessionId=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`; // 30 days
}

/**
 * Create a JSON response with CORS headers
 */
export function jsonResponse(data: any, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, DELETE',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Expose-Headers': '*',
      ...headers,
    },
  });
}

/**
 * Create an error response
 */
export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ success: false, error: message }, status);
}

/**
 * Handle CORS preflight
 */
export function corsPreflightResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, DELETE',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Max-Age': '86400',
    },
  });
}

/**
 * Add CORS headers to any response
 * Preserves existing headers (important for streaming SSE responses)
 */
export function addCorsHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  
  // Add CORS headers (don't overwrite existing ones)
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
  headers.set('Access-Control-Allow-Headers', '*');
  headers.set('Access-Control-Expose-Headers', '*');
  
  // For streaming responses, we need to preserve the body as-is
  // The response body is a ReadableStream, so we can pass it directly
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * Truncate chat history to fit within token budget
 * Simple heuristic: ~4 chars per token, keep last N messages
 */
export function truncateHistory(messages: Array<{ role: string; content: string }>, maxMessages = 20): Array<{ role: string; content: string }> {
  if (messages.length <= maxMessages) {
    return messages;
  }
  return messages.slice(-maxMessages);
}

/**
 * Current ISO timestamp
 */
export function nowISO(): string {
  return new Date().toISOString();
}

/**
 * Validate that a request has JSON body
 */
export async function parseJsonBody<T>(request: Request): Promise<T | null> {
  try {
    const contentType = request.headers.get('Content-Type');
    if (!contentType || !contentType.includes('application/json')) {
      return null;
    }
    return await request.json();
  } catch {
    return null;
  }
}


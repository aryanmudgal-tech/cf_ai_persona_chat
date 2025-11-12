/**
 * Main Worker entry point
 * Routes requests to Durable Objects and serves API endpoints
 */

import { ConversationDO } from './convo_do';
import { listPersonas, isValidPersona } from './personas';
import {
  generateSessionId,
  getSessionIdFromCookie,
  createSessionCookie,
  jsonResponse,
  errorResponse,
  corsPreflightResponse,
  parseJsonBody,
  addCorsHeaders,
} from './utils';
import { ChatRequest, InitRequest, ResetRequest } from './schema';

export { ConversationDO };

export interface Env {
  AI: Ai;
  CONVO_DO: DurableObjectNamespace;
  ALLOWED_PERSONAS?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url);

      // Handle CORS preflight - must be first
      if (request.method === 'OPTIONS') {
        return corsPreflightResponse();
      }

    // API routes
    if (url.pathname === '/api/personas' && request.method === 'GET') {
      return handleGetPersonas();
    }

    if (url.pathname === '/api/init' && request.method === 'POST') {
      return handleInit(request, env);
    }

    if (url.pathname === '/api/send' && request.method === 'POST') {
      return handleSend(request, env);
    }

    if (url.pathname === '/api/history' && request.method === 'GET') {
      return handleGetHistory(request, env);
    }

    if (url.pathname === '/api/reset' && request.method === 'POST') {
      return handleReset(request, env);
    }

    // Health check
    if (url.pathname === '/health' && request.method === 'GET') {
      return jsonResponse({ status: 'ok', timestamp: new Date().toISOString() });
    }

    // Root redirect
    if (url.pathname === '/') {
      return new Response('Cloudflare AI Persona Chat API. See /api/personas to get started.', {
        headers: {
          'Content-Type': 'text/plain',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    return errorResponse('Not found', 404);
    } catch (error) {
      console.error('Worker error:', error);
      return errorResponse(
        error instanceof Error ? error.message : 'Internal server error',
        500
      );
    }
  },
};

/**
 * Get list of available personas
 */
function handleGetPersonas(): Response {
  const personas = listPersonas();
  return jsonResponse({
    success: true,
    data: personas,
  });
}

/**
 * Initialize a conversation session
 * POST /api/init
 * Body: { sessionId?, persona }
 */
async function handleInit(request: Request, env: Env): Promise<Response> {
  const body = await parseJsonBody<{ sessionId?: string; persona: string }>(request);
  
  if (!body || !body.persona) {
    return errorResponse('Missing persona');
  }

  if (!isValidPersona(body.persona)) {
    return errorResponse('Invalid persona');
  }

  // Get or create session ID
  let sessionId = body.sessionId;
  let setCookie = false;

  if (!sessionId) {
    const cookieHeader = request.headers.get('Cookie');
    sessionId = getSessionIdFromCookie(cookieHeader);
  }

  if (!sessionId) {
    sessionId = generateSessionId();
    setCookie = true;
  }

  // Get DO stub
  const id = env.CONVO_DO.idFromName(sessionId);
  const stub = env.CONVO_DO.get(id);

  // Forward to DO
  const doRequest = new Request('https://do/do/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ persona: body.persona }),
  });

  const response = await stub.fetch(doRequest);
  const data = await response.json();

  // Add session cookie if new
  if (setCookie && response.ok) {
    const headers = new Headers({
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, DELETE',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Expose-Headers': '*',
    });
    headers.set('Set-Cookie', createSessionCookie(sessionId));
    return new Response(JSON.stringify({ ...data, sessionId }), {
      status: response.status,
      headers,
    });
  }

  // Add CORS headers to response
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, DELETE',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Expose-Headers': '*',
  });
  return new Response(JSON.stringify({ ...data, sessionId }), {
    status: response.status,
    headers,
  });
}

/**
 * Send a message to the conversation
 * POST /api/send
 * Body: { sessionId?, persona?, message, stream? }
 */
async function handleSend(request: Request, env: Env): Promise<Response> {
  const body = await parseJsonBody<{
    sessionId?: string;
    persona?: string;
    message: string;
    stream?: boolean;
  }>(request);

  if (!body || !body.message) {
    return errorResponse('Missing message');
  }

  // Get session ID
  let sessionId = body.sessionId;
  if (!sessionId) {
    const cookieHeader = request.headers.get('Cookie');
    sessionId = getSessionIdFromCookie(cookieHeader);
  }

  if (!sessionId) {
    return errorResponse('No session ID provided');
  }

  // If persona provided, initialize first
  if (body.persona) {
    if (!isValidPersona(body.persona)) {
      return errorResponse('Invalid persona');
    }

    const id = env.CONVO_DO.idFromName(sessionId);
    const stub = env.CONVO_DO.get(id);

    const initRequest = new Request('https://do/do/init', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ persona: body.persona }),
    });

    const initResponse = await stub.fetch(initRequest);
    if (!initResponse.ok) {
      return initResponse;
    }
  }

  // Get DO stub
  const id = env.CONVO_DO.idFromName(sessionId);
  const stub = env.CONVO_DO.get(id);

  // Forward to DO
  const doRequest = new Request('https://do/do/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: body.message,
      stream: body.stream !== false, // default true
    }),
  });

  const response = await stub.fetch(doRequest);
  
  // Add CORS headers to response (including streaming SSE responses)
  return addCorsHeaders(response);
}

/**
 * Get conversation history
 * GET /api/history?sessionId=xxx
 */
async function handleGetHistory(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  let sessionId = url.searchParams.get('sessionId');

  if (!sessionId) {
    const cookieHeader = request.headers.get('Cookie');
    sessionId = getSessionIdFromCookie(cookieHeader);
  }

  if (!sessionId) {
    return errorResponse('No session ID provided');
  }

  // Get DO stub
  const id = env.CONVO_DO.idFromName(sessionId);
  const stub = env.CONVO_DO.get(id);

  // Forward to DO
  const doRequest = new Request('https://do/do/history', {
    method: 'GET',
  });

  const response = await stub.fetch(doRequest);
  
  // Add CORS headers to response
  return addCorsHeaders(response);
}

/**
 * Reset conversation (clear messages)
 * POST /api/reset
 * Body: { sessionId? }
 */
async function handleReset(request: Request, env: Env): Promise<Response> {
  const body = await parseJsonBody<{ sessionId?: string }>(request);
  
  let sessionId = body?.sessionId;
  if (!sessionId) {
    const cookieHeader = request.headers.get('Cookie');
    sessionId = getSessionIdFromCookie(cookieHeader);
  }

  if (!sessionId) {
    return errorResponse('No session ID provided');
  }

  // Get DO stub
  const id = env.CONVO_DO.idFromName(sessionId);
  const stub = env.CONVO_DO.get(id);

  // Forward to DO
  const doRequest = new Request('https://do/do/reset', {
    method: 'POST',
  });

  const response = await stub.fetch(doRequest);
  
  // Add CORS headers to response
  return addCorsHeaders(response);
}


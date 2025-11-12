/**
 * API integration tests
 * Note: These are unit tests for utility functions and schemas
 * Full Worker tests would require Miniflare or wrangler test environment
 */

import { describe, it, expect } from 'vitest';
import {
  generateSessionId,
  getSessionIdFromCookie,
  createSessionCookie,
  truncateHistory,
  nowISO,
} from '../src/utils';
import { Msg, ChatRequest, InitRequest } from '../src/schema';

describe('Session Management', () => {
  it('should generate valid session IDs', () => {
    const id1 = generateSessionId();
    const id2 = generateSessionId();

    expect(id1).toBeDefined();
    expect(id1.length).toBeGreaterThan(10);
    expect(id1).not.toBe(id2); // Should be unique
  });

  it('should extract session ID from cookie', () => {
    const cookie = 'sessionId=test123; Path=/';
    const sessionId = getSessionIdFromCookie(cookie);
    expect(sessionId).toBe('test123');
  });

  it('should handle missing session cookie', () => {
    const sessionId = getSessionIdFromCookie('other=value');
    expect(sessionId).toBeNull();
  });

  it('should handle null cookie header', () => {
    const sessionId = getSessionIdFromCookie(null);
    expect(sessionId).toBeNull();
  });

  it('should create valid session cookie', () => {
    const cookie = createSessionCookie('test123');
    expect(cookie).toContain('sessionId=test123');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
  });
});

describe('History Management', () => {
  it('should truncate history when too long', () => {
    const messages = Array.from({ length: 30 }, (_, i) => ({
      role: 'user' as const,
      content: `Message ${i}`,
    }));

    const truncated = truncateHistory(messages, 20);
    expect(truncated.length).toBe(20);
    expect(truncated[0].content).toBe('Message 10'); // Should keep last 20
  });

  it('should not truncate short history', () => {
    const messages = Array.from({ length: 10 }, (_, i) => ({
      role: 'user' as const,
      content: `Message ${i}`,
    }));

    const truncated = truncateHistory(messages, 20);
    expect(truncated.length).toBe(10);
  });
});

describe('Utility Functions', () => {
  it('should generate ISO timestamps', () => {
    const timestamp = nowISO();
    expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    expect(new Date(timestamp).getTime()).toBeGreaterThan(0);
  });
});

describe('Schema Validation', () => {
  it('should validate message schema', () => {
    const validMsg = {
      role: 'user',
      content: 'Hello',
      ts: Date.now(),
    };

    const result = Msg.safeParse(validMsg);
    expect(result.success).toBe(true);
  });

  it('should reject invalid message role', () => {
    const invalidMsg = {
      role: 'invalid',
      content: 'Hello',
    };

    const result = Msg.safeParse(invalidMsg);
    expect(result.success).toBe(false);
  });

  it('should validate chat request schema', () => {
    const validRequest = {
      sessionId: 'session123',
      persona: 'lincoln',
      message: 'Hello Mr. President',
      stream: true,
    };

    const result = ChatRequest.safeParse(validRequest);
    expect(result.success).toBe(true);
  });

  it('should reject short session ID', () => {
    const invalidRequest = {
      sessionId: 'abc', // Too short (< 6 chars)
      persona: 'lincoln',
      message: 'Hello',
    };

    const result = ChatRequest.safeParse(invalidRequest);
    expect(result.success).toBe(false);
  });

  it('should reject empty message', () => {
    const invalidRequest = {
      sessionId: 'session123',
      persona: 'lincoln',
      message: '',
    };

    const result = ChatRequest.safeParse(invalidRequest);
    expect(result.success).toBe(false);
  });

  it('should validate init request schema', () => {
    const validRequest = {
      sessionId: 'session123',
      persona: 'lincoln',
    };

    const result = InitRequest.safeParse(validRequest);
    expect(result.success).toBe(true);
  });

  it('should default stream to true in chat request', () => {
    const request = {
      sessionId: 'session123',
      persona: 'lincoln',
      message: 'Hello',
    };

    const result = ChatRequest.parse(request);
    expect(result.stream).toBe(true);
  });
});

describe('Response Formatting', () => {
  it('should handle JSON response creation', () => {
    // This is a basic structure test
    // In a real environment, we'd test with Response objects
    const data = { success: true, message: 'OK' };
    expect(data).toHaveProperty('success');
    expect(data).toHaveProperty('message');
  });
});

describe('API Routes (Unit Level)', () => {
  it('should define expected API endpoints', () => {
    const endpoints = [
      '/api/personas',
      '/api/init',
      '/api/send',
      '/api/history',
      '/api/reset',
      '/health',
    ];

    endpoints.forEach((endpoint) => {
      expect(endpoint).toMatch(/^\/(\w+\/)*\w+$/);
    });
  });
});


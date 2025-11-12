/**
 * Frontend logic for Historical Persona Chat
 */

// API base URL - use relative path for same-origin, or configure for dev
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://localhost:8787'
  : '';

interface Persona {
  id: string;
  displayName: string;
  description: string;
  yearLimit: number;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  ts?: number;
}

let sessionId: string | null = null;
let currentPersona: string | null = null;
let isStreaming = false;
let personas: Persona[] = [];

// DOM elements
const personaSelect = document.getElementById('personaSelect') as HTMLSelectElement;
const resetBtn = document.getElementById('resetBtn') as HTMLButtonElement;
const chatMessages = document.getElementById('chatMessages') as HTMLDivElement;
const messageInput = document.getElementById('messageInput') as HTMLTextAreaElement;
const sendBtn = document.getElementById('sendBtn') as HTMLButtonElement;
const sendBtnText = document.getElementById('sendBtnText') as HTMLSpanElement;
const cutoffBanner = document.getElementById('cutoffBanner') as HTMLDivElement;
const cutoffText = document.getElementById('cutoffText') as HTMLSpanElement;
const errorToast = document.getElementById('errorToast') as HTMLDivElement;

/**
 * Initialize app
 */
async function init() {
  // Get session ID from cookie
  sessionId = getCookie('sessionId');

  // Load personas
  await loadPersonas();

  // Event listeners
  personaSelect.addEventListener('change', handlePersonaChange);
  resetBtn.addEventListener('click', handleReset);
  sendBtn.addEventListener('click', handleSend);
  messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  // Auto-select first persona if available
  if (personas.length > 0) {
    personaSelect.value = personas[0].id;
    await handlePersonaChange();
  }
}

/**
 * Load available personas from API
 */
async function loadPersonas() {
  try {
    const response = await fetch(`${API_BASE}/api/personas`);
    const data = await response.json();

    if (data.success && data.data) {
      personas = data.data;
      populatePersonaSelect();
    } else {
      showError('Failed to load personas');
    }
  } catch (error) {
    console.error('Load personas error:', error);
    showError('Failed to connect to API');
  }
}

/**
 * Populate persona dropdown
 */
function populatePersonaSelect() {
  personaSelect.innerHTML = '';
  
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = 'Select a persona...';
  personaSelect.appendChild(placeholder);

  personas.forEach((persona) => {
    const option = document.createElement('option');
    option.value = persona.id;
    option.textContent = `${persona.displayName} (${persona.yearLimit > 0 ? persona.yearLimit : Math.abs(persona.yearLimit) + ' BC'})`;
    personaSelect.appendChild(option);
  });
}

/**
 * Handle persona selection change
 */
async function handlePersonaChange() {
  const personaId = personaSelect.value;
  if (!personaId) return;

  const persona = personas.find((p) => p.id === personaId);
  if (!persona) return;

  // Show cutoff banner
  cutoffText.textContent = `📜 Knowledge cutoff: ${persona.yearLimit > 0 ? persona.yearLimit : Math.abs(persona.yearLimit) + ' BC'} • ${persona.displayName} will not know about events after this date.`;
  cutoffBanner.style.display = 'block';

  // Initialize session with new persona
  try {
    const response = await fetch(`${API_BASE}/api/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        persona: personaId,
      }),
      credentials: 'include',
    });

    const data = await response.json();

    if (data.success) {
      currentPersona = personaId;
      if (data.sessionId) {
        sessionId = data.sessionId;
      }

      // Clear chat and load history
      clearChat();
      await loadHistory();
    } else {
      showError(data.error || 'Failed to initialize session');
    }
  } catch (error) {
    console.error('Init error:', error);
    showError('Failed to initialize session');
  }
}

/**
 * Load conversation history
 */
async function loadHistory() {
  if (!sessionId) return;

  try {
    const response = await fetch(`${API_BASE}/api/history?sessionId=${sessionId}`, {
      credentials: 'include',
    });
    const data = await response.json();

    if (data.success && data.data && data.data.messages) {
      clearChat();
      data.data.messages.forEach((msg: Message) => {
        addMessage(msg.role, msg.content, false);
      });
      scrollToBottom();
    }
  } catch (error) {
    console.error('Load history error:', error);
  }
}

/**
 * Handle send message
 */
async function handleSend() {
  if (isStreaming || !currentPersona) return;

  const message = messageInput.value.trim();
  if (!message) return;

  // Add user message to UI
  addMessage('user', message);
  messageInput.value = '';
  disableInput();

  try {
    // Create assistant message placeholder
    const assistantMsgId = addMessage('assistant', '', true);

    // Send message with streaming
    const response = await fetch(`${API_BASE}/api/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        persona: currentPersona,
        message,
        stream: true,
      }),
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Failed to send message');
    }

    // Handle SSE stream
    await handleSSEStream(response.body!, assistantMsgId);
  } catch (error) {
    console.error('Send error:', error);
    showError('Failed to send message');
  } finally {
    enableInput();
  }
}

/**
 * Handle Server-Sent Events stream
 */
async function handleSSEStream(stream: ReadableStream, messageId: string) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullResponse = '';

  isStreaming = true;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (!data.trim()) continue;

          try {
            const parsed = JSON.parse(data);
            
            if (parsed.token) {
              fullResponse += parsed.token;
              updateMessage(messageId, fullResponse, true);
              scrollToBottom();
            }
          } catch {
            // Skip invalid JSON
          }
        } else if (line.startsWith('event: done')) {
          updateMessage(messageId, fullResponse, false);
          break;
        } else if (line.startsWith('event: error')) {
          showError('Stream error occurred');
          break;
        }
      }
    }
  } finally {
    isStreaming = false;
    reader.releaseLock();
  }
}

/**
 * Handle reset conversation
 */
async function handleReset() {
  if (!sessionId || isStreaming) return;

  if (!confirm('Clear conversation history?')) return;

  try {
    const response = await fetch(`${API_BASE}/api/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
      credentials: 'include',
    });

    const data = await response.json();

    if (data.success) {
      clearChat();
    } else {
      showError(data.error || 'Failed to reset');
    }
  } catch (error) {
    console.error('Reset error:', error);
    showError('Failed to reset conversation');
  }
}

/**
 * Add a message to the chat
 */
function addMessage(role: 'user' | 'assistant', content: string, streaming = false): string {
  const messageId = `msg-${Date.now()}-${Math.random()}`;
  
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${role}`;
  messageDiv.id = messageId;

  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = role === 'user' ? '👤' : '🎭';

  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';

  const roleLabel = document.createElement('div');
  roleLabel.className = 'message-role';
  roleLabel.textContent = role === 'user' ? 'You' : (currentPersona ? personas.find(p => p.id === currentPersona)?.displayName || 'Assistant' : 'Assistant');

  const textDiv = document.createElement('div');
  textDiv.className = 'message-text';
  textDiv.textContent = content || '';

  contentDiv.appendChild(roleLabel);
  contentDiv.appendChild(textDiv);

  if (streaming) {
    const streamIndicator = document.createElement('span');
    streamIndicator.className = 'message-streaming';
    contentDiv.appendChild(streamIndicator);
  }

  messageDiv.appendChild(avatar);
  messageDiv.appendChild(contentDiv);

  // Remove welcome message if present
  const welcomeMsg = chatMessages.querySelector('.welcome-message');
  if (welcomeMsg) {
    welcomeMsg.remove();
  }

  chatMessages.appendChild(messageDiv);
  scrollToBottom();

  return messageId;
}

/**
 * Update a message content
 */
function updateMessage(messageId: string, content: string, streaming: boolean) {
  const messageDiv = document.getElementById(messageId);
  if (!messageDiv) return;

  const textDiv = messageDiv.querySelector('.message-text');
  if (textDiv) {
    textDiv.textContent = content;
  }

  const streamIndicator = messageDiv.querySelector('.message-streaming');
  if (!streaming && streamIndicator) {
    streamIndicator.remove();
  }
}

/**
 * Clear chat messages
 */
function clearChat() {
  chatMessages.innerHTML = '';
}

/**
 * Scroll to bottom of chat
 */
function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Disable input during streaming
 */
function disableInput() {
  messageInput.disabled = true;
  sendBtn.disabled = true;
  resetBtn.disabled = true;
  sendBtnText.textContent = 'Sending...';
}

/**
 * Enable input after streaming
 */
function enableInput() {
  messageInput.disabled = false;
  sendBtn.disabled = false;
  resetBtn.disabled = false;
  sendBtnText.textContent = 'Send';
  messageInput.focus();
}

/**
 * Show error toast
 */
function showError(message: string) {
  errorToast.textContent = message;
  errorToast.style.display = 'block';
  setTimeout(() => {
    errorToast.style.display = 'none';
  }, 4000);
}

/**
 * Get cookie value
 */
function getCookie(name: string): string | null {
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [key, value] = cookie.trim().split('=');
    if (key === name) {
      return value;
    }
  }
  return null;
}

// Initialize on load
init();


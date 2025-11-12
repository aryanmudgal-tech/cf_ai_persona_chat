/**
 * Frontend logic for Historical Persona Chat
 * This is the compiled/plain JS version for browser compatibility
 */

// API base URL - use relative path for same-origin, or configure for dev
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? 'http://localhost:8787'
  : 'https://cf_ai_persona_chat.aryanmudgal4493.workers.dev';

let sessionId = null;
let currentPersona = null;
let isStreaming = false;
let personas = [];

// DOM elements
const personaSelect = document.getElementById('personaSelect');
const resetBtn = document.getElementById('resetBtn');
const chatMessages = document.getElementById('chatMessages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const sendBtnText = document.getElementById('sendBtnText');
const cutoffBanner = document.getElementById('cutoffBanner');
const cutoffText = document.getElementById('cutoffText');
const errorToast = document.getElementById('errorToast');
const sidebar = document.getElementById('sidebar');
const toggleSidebarBtn = document.getElementById('toggleSidebar');
const newConversationBtn = document.getElementById('newConversation');
const conversationList = document.getElementById('conversationList');

// Conversation management
let currentConversationId = null;
const STORAGE_KEY = 'persona_chat_conversations';

/**
 * Generate a random session ID
 */
function generateSessionId() {
  return 'session_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

/**
 * Load conversations from localStorage
 */
function loadConversations() {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored ? JSON.parse(stored) : [];
}

/**
 * Save conversations to localStorage
 */
function saveConversations(conversations) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
}

/**
 * Create a new conversation
 */
function createNewConversation() {
  const conversationId = 'conv_' + Date.now();
  const conversation = {
    id: conversationId,
    sessionId: generateSessionId(),
    persona: null,
    title: 'New Conversation',
    preview: 'No messages yet',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  const conversations = loadConversations();
  conversations.unshift(conversation); // Add to beginning
  saveConversations(conversations);
  
  return conversation;
}

/**
 * Update conversation
 */
function updateConversation(conversationId, updates) {
  const conversations = loadConversations();
  const index = conversations.findIndex(c => c.id === conversationId);
  
  if (index !== -1) {
    conversations[index] = {
      ...conversations[index],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    saveConversations(conversations);
  }
}

/**
 * Delete conversation
 */
function deleteConversation(conversationId) {
  const conversations = loadConversations();
  const filtered = conversations.filter(c => c.id !== conversationId);
  saveConversations(filtered);
  renderConversationList();
}

/**
 * Load a conversation
 */
async function loadConversation(conversationId) {
  const conversations = loadConversations();
  const conversation = conversations.find(c => c.id === conversationId);
  
  if (!conversation) return;
  
  currentConversationId = conversationId;
  sessionId = conversation.sessionId;
  
  // Set persona if exists
  if (conversation.persona) {
    currentPersona = conversation.persona;
    personaSelect.value = conversation.persona;
    await handlePersonaChange();
  } else {
    clearChat();
  }
  
  renderConversationList();
}

/**
 * Render conversation list in sidebar
 */
function renderConversationList() {
  const conversations = loadConversations();
  conversationList.innerHTML = '';
  
  if (conversations.length === 0) {
    conversationList.innerHTML = '<p style="text-align: center; color: var(--text-dim); padding: 20px; font-size: 0.9rem;">No conversations yet</p>';
    return;
  }
  
  conversations.forEach(conv => {
    const item = document.createElement('div');
    item.className = 'conversation-item' + (conv.id === currentConversationId ? ' active' : '');
    item.onclick = () => loadConversation(conv.id);
    
    const personaName = conv.persona ? personas.find(p => p.id === conv.persona)?.displayName || conv.persona : 'Select persona';
    
    const time = new Date(conv.updatedAt);
    const timeStr = time.toLocaleDateString() + ' ' + time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    item.innerHTML = `
      <div class="conversation-persona">${personaName}</div>
      <div class="conversation-preview">${conv.preview}</div>
      <div class="conversation-time">${timeStr}</div>
      <button class="conversation-delete" onclick="event.stopPropagation(); deleteConversation('${conv.id}')">🗑️</button>
    `;
    
    conversationList.appendChild(item);
  });
}

/**
 * Save current conversation state
 */
function saveCurrentConversation(firstMessage = null) {
  if (!currentConversationId) return;
  
  const updates = {
    persona: currentPersona,
    sessionId: sessionId,
  };
  
  if (firstMessage) {
    updates.title = firstMessage.substring(0, 50) + (firstMessage.length > 50 ? '...' : '');
    updates.preview = firstMessage.substring(0, 80);
  }
  
  updateConversation(currentConversationId, updates);
  renderConversationList();
}

/**
 * Initialize app
 */
async function init() {
  // Load personas first
  await loadPersonas();

  // Initialize conversations
  let conversations = loadConversations();
  
  // Create first conversation if none exist
  if (conversations.length === 0) {
    const newConv = createNewConversation();
    currentConversationId = newConv.id;
    sessionId = newConv.sessionId;
  } else {
    // Load the most recent conversation
    const mostRecent = conversations[0];
    currentConversationId = mostRecent.id;
    sessionId = mostRecent.sessionId;
    
    if (mostRecent.persona) {
      currentPersona = mostRecent.persona;
      personaSelect.value = mostRecent.persona;
    }
  }

  // Render conversation list
  renderConversationList();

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
  
  // Sidebar event listeners
  toggleSidebarBtn.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
  });
  
  newConversationBtn.addEventListener('click', () => {
    const newConv = createNewConversation();
    loadConversation(newConv.id);
  });

  // Load history for current conversation if persona exists
  if (currentPersona) {
    await loadHistory();
  }
}

/**
 * Fallback personas if API fails
 */
const FALLBACK_PERSONAS = [
  { id: 'lincoln', displayName: 'Abraham Lincoln', description: '16th President of the United States (1809-1865)', yearLimit: 1865 },
  { id: 'churchill', displayName: 'Winston Churchill', description: 'British Prime Minister and wartime leader (1874-1965)', yearLimit: 1965 },
  { id: 'marie_curie', displayName: 'Marie Curie', description: 'Nobel Prize-winning physicist and chemist (1867-1934)', yearLimit: 1934 },
  { id: 'cleopatra', displayName: 'Cleopatra VII', description: 'Last active ruler of the Ptolemaic Kingdom of Egypt (69 BC - 30 BC)', yearLimit: -30 },
  { id: 'gandhi', displayName: 'Mahatma Gandhi', description: 'Leader of Indian independence movement (1869-1948)', yearLimit: 1948 },
];

/**
 * Load available personas from API
 */
async function loadPersonas() {
  try {
    // Add timeout to fetch (5 seconds)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${API_BASE}/api/personas`, {
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    if (data.success && data.data && data.data.length > 0) {
      personas = data.data;
      populatePersonaSelect();
      console.log('Loaded personas from API');
    } else {
      throw new Error('Invalid response from API');
    }
  } catch (error) {
    console.error('Load personas error:', error);
    console.log('Using fallback personas');
    
    // Use fallback personas
    personas = FALLBACK_PERSONAS;
    populatePersonaSelect();
    
    // Show warning but don't block the UI
    if (error.name === 'AbortError') {
      console.warn('API request timed out - using fallback personas');
    } else {
      console.warn('API unavailable - using fallback personas. Make sure Worker is running on port 8787');
    }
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

  // If switching personas, generate a new session ID
  if (currentPersona && currentPersona !== personaId) {
    sessionId = generateSessionId();
    console.log('Switching persona, new session:', sessionId);
  }

  // Initialize session with new persona
  try {
    const response = await fetch(`${API_BASE}/api/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        persona: personaId,
      }),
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
      
      // Save conversation with updated persona
      saveCurrentConversation();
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
    const response = await fetch(`${API_BASE}/api/history?sessionId=${sessionId}`);
    const data = await response.json();

    if (data.success && data.data && data.data.messages) {
      clearChat();
      data.data.messages.forEach((msg) => {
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

  // Save conversation with first message
  const conversations = loadConversations();
  const conv = conversations.find(c => c.id === currentConversationId);
  if (conv && conv.preview === 'No messages yet') {
    saveCurrentConversation(message);
  }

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
    });

    if (!response.ok) {
      throw new Error('Failed to send message');
    }

    // Handle SSE stream
    await handleSSEStream(response.body, assistantMsgId);
    
    // Update conversation timestamp
    saveCurrentConversation();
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
async function handleSSEStream(stream, messageId) {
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
function addMessage(role, content, streaming = false) {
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
function updateMessage(messageId, content, streaming) {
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
function showError(message) {
  errorToast.textContent = message;
  errorToast.style.display = 'block';
  setTimeout(() => {
    errorToast.style.display = 'none';
  }, 4000);
}

/**
 * Get cookie value
 */
function getCookie(name) {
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


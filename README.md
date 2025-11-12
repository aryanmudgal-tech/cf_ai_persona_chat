# cf_ai_persona_chat

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-orange)](https://workers.cloudflare.com/)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-orange)](https://pages.cloudflare.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue)](https://www.typescriptlang.org/)

> AI-powered historical persona chat application built with Cloudflare Workers AI, Durable Objects, and Pages.

Chat with historical figures who role-play with era-appropriate knowledge and tone. Each persona is constrained by their historical knowledge cutoff date, ensuring authentic conversations grounded in their time period.

## 🎭 Available Personas

- **Abraham Lincoln** (1809-1865) - 16th President of the United States
- **Winston Churchill** (1874-1965) - British Prime Minister and wartime leader
- **Marie Curie** (1867-1934) - Nobel Prize-winning physicist and chemist
- **Cleopatra VII** (69 BC - 30 BC) - Last Pharaoh of Egypt
- **Mahatma Gandhi** (1869-1948) - Leader of Indian independence movement

## 📋 Cloudflare Requirements Met

This project fulfills all requirements for the Cloudflare AI assignment:

| Requirement | Implementation | Technology |
|------------|----------------|-----------|
| **LLM** | Llama 3.3 via Workers AI | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |
| **User Input** | Chat interface with streaming | Cloudflare Pages + SSE |
| **Memory/State** | Persistent conversation history | Durable Objects |
| **Workflow/Coordination** | API routing & DO orchestration | Cloudflare Workers |

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- A Cloudflare account (free tier works)
- Wrangler CLI installed globally or via npx

### Local Development

1. **Clone and install dependencies:**

```bash
git clone <your-repo-url> cf_ai_persona_chat
cd cf_ai_persona_chat
npm install
```

2. **Start the development server:**

```bash
npm run dev
```

This starts the Worker on `http://localhost:8787` and serves the Pages frontend.

3. **Open your browser:**

Navigate to `http://localhost:8787` (or the port shown in terminal) to interact with the app.

### Deploy to Cloudflare

1. **Login to Wrangler:**

```bash
npx wrangler login
```

2. **Deploy the Worker:**

```bash
npm run deploy:worker
```

3. **Deploy the Pages:**

```bash
npm run deploy:pages
```

Or deploy both at once:

```bash
npm run deploy
```

4. **Access your deployed app:**

Your Worker will be deployed at: `https://cf_ai_persona_chat.<your-subdomain>.workers.dev`

Your Pages site will be at: `https://cf_ai_persona_chat.pages.dev`

**Note:** You may need to update the `API_BASE` constant in `pages/app.js` to point to your deployed Worker URL for production.

### Live Demo

**Deployed Application:**
- 🌐 **Frontend:** https://ac2504b1.cf-ai-persona-chat.pages.dev
- ⚡ **API Worker:** https://cf_ai_persona_chat.aryanmudgal4493.workers.dev

Try it now - no installation required!

## 🏗️ Architecture

```
┌─────────────────┐
│  Cloudflare     │
│  Pages          │ ◄── User Interface (HTML/CSS/JS)
│  (Frontend)     │
└────────┬────────┘
         │ HTTP/SSE
         ▼
┌─────────────────┐
│  Cloudflare     │
│  Worker         │ ◄── API Router & Request Handler
│  (index.ts)     │
└────────┬────────┘
         │
         ├──────────────────┐
         ▼                  ▼
┌─────────────────┐  ┌──────────────────┐
│  Durable        │  │  Workers AI      │
│  Objects        │  │  (Llama 3.3)     │
│  (State)        │  │  (LLM)           │
└─────────────────┘  └──────────────────┘
```

### Component Breakdown

**Frontend (Pages):**
- `pages/index.html` - Chat UI structure
- `pages/styles.css` - Modern dark-mode styling
- `pages/app.js` - Client-side logic, SSE streaming, state management

**Backend (Worker):**
- `src/index.ts` - Main Worker router
- `src/convo_do.ts` - Durable Object for conversation state
- `src/ai.ts` - Workers AI wrapper (Llama 3.3)
- `src/personas.ts` - Persona registry with system prompts
- `src/streaming.ts` - Server-Sent Events helpers
- `src/schema.ts` - Zod schemas for type safety
- `src/utils.ts` - Utilities (sessions, cookies, JSON responses)

## 📡 API Endpoints

### `GET /api/personas`
List all available personas.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "lincoln",
      "displayName": "Abraham Lincoln",
      "description": "16th President of the United States (1809-1865)",
      "yearLimit": 1865
    }
  ]
}
```

### `POST /api/init`
Initialize a conversation session.

**Request:**
```json
{
  "sessionId": "optional-session-id",
  "persona": "lincoln"
}
```

**Response:**
```json
{
  "success": true,
  "sessionId": "generated-or-provided-id",
  "data": {
    "persona": "lincoln",
    "displayName": "Abraham Lincoln",
    "yearLimit": 1865
  }
}
```

### `POST /api/send`
Send a message and receive streaming AI response.

**Request:**
```json
{
  "sessionId": "session-id",
  "persona": "lincoln",
  "message": "What are your thoughts on democracy?",
  "stream": true
}
```

**Response:** Server-Sent Events stream with tokens

### `GET /api/history?sessionId=<id>`
Retrieve conversation history.

### `POST /api/reset`
Clear conversation history (keeps persona).

**Request:**
```json
{
  "sessionId": "session-id"
}
```

## 🧪 Testing

Run tests:

```bash
npm test
```

Tests cover:
- API endpoint functionality
- Persona prompt validation
- Session management
- Streaming responses

## 🔐 Security Features

- **HttpOnly Cookies**: Session IDs stored securely
- **Rate Limiting**: Per-session rate limiting (20 requests/minute)
- **Input Validation**: Zod schemas for all inputs
- **CORS**: Configured for cross-origin requests
- **Isolated State**: Each session uses separate Durable Object

## 🎯 Key Features

### Historical Accuracy
Each persona has a strict knowledge cutoff date. The LLM is instructed to:
- Refuse knowledge of events after the persona's death
- Maintain era-appropriate language and tone
- Offer speculation based only on historical context available to them

### Streaming Responses
Real-time token streaming via Server-Sent Events provides:
- Immediate user feedback
- Better perceived performance
- Lower time-to-first-byte

### Persistent Memory
Durable Objects ensure:
- Conversation history persists across page refreshes
- Each session is isolated
- State is automatically replicated and backed up

### Responsive UI
- Dark mode design
- Mobile-friendly interface
- Auto-scroll chat window
- Streaming token animation

## 📝 Configuration

### Environment Variables (optional)

In `wrangler.toml`:

```toml
[vars]
ALLOWED_PERSONAS = "lincoln,churchill,marie_curie,cleopatra"
```

### Changing AI Model

To use a different model, edit `src/ai.ts`:

```typescript
const response = await ai.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
  // Change model identifier here
  ...
});
```

Available models: [Workers AI Models](https://developers.cloudflare.com/workers-ai/models/)

## 🐛 Troubleshooting

**Issue:** Worker fails to start locally
- **Solution:** Ensure you're using Node 18+ and have latest Wrangler: `npm install -g wrangler@latest`

**Issue:** SSE streaming not working
- **Solution:** Check browser DevTools Network tab, ensure response `Content-Type` is `text/event-stream`

**Issue:** Durable Object errors
- **Solution:** Run `wrangler dev` with `--persist` flag to enable local persistence

**Issue:** "AI request failed"
- **Solution:** Ensure your Cloudflare account has Workers AI enabled (may need to verify payment method even for free tier)

## 📚 Learn More

- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [Durable Objects Guide](https://developers.cloudflare.com/durable-objects/)
- [Workers AI Documentation](https://developers.cloudflare.com/workers-ai/)
- [Cloudflare Pages](https://developers.cloudflare.com/pages/)

## 📄 License

MIT License - see LICENSE file for details

## 🤝 Contributing

This is a Cloudflare assignment submission. Feel free to fork and adapt for your own use!

---

**Built with ❤️ using Cloudflare's edge platform**


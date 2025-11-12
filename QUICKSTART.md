# Quick Start Guide

Get up and running with Historical Persona Chat in 5 minutes.

## 🚀 Local Development (3 commands)

```bash
# 1. Install dependencies
npm install

# 2. Start dev server
npm run dev

# 3. Open browser
# Navigate to http://localhost:8787
```

That's it! The app is now running locally.

## 🌐 Deploy to Cloudflare (2 commands)

```bash
# 1. Login to Cloudflare
npx wrangler login

# 2. Deploy everything
npm run deploy
```

Your app will be live at:
- Worker: `https://cf_ai_persona_chat.<your-subdomain>.workers.dev`
- Pages: `https://cf_ai_persona_chat.pages.dev`

## 🧪 Run Tests

```bash
npm test
```

## 📁 Project Structure

```
cf_ai_persona_chat/
├── src/               # Backend (Workers + Durable Objects)
│   ├── index.ts       # Main Worker router
│   ├── convo_do.ts    # Durable Object for state
│   ├── ai.ts          # Workers AI integration
│   └── ...
├── pages/             # Frontend (Cloudflare Pages)
│   ├── index.html     # UI
│   ├── styles.css     # Styling
│   └── app.js         # Client logic
├── tests/             # Test suite
├── README.md          # Full documentation
├── PROMPTS.md         # AI prompts documentation
└── wrangler.toml      # Cloudflare config
```

## 🎭 Try It Out

1. Select a persona (Lincoln, Churchill, Curie, or Cleopatra)
2. Ask them questions
3. Watch them respond in real-time with era-appropriate knowledge
4. Test the knowledge cutoff by asking about events after their time!

## 💡 Example Conversations

**With Lincoln:**
- "What are your thoughts on democracy?"
- "Tell me about the Emancipation Proclamation"
- "What do you think about the internet?" (Tests cutoff)

**With Churchill:**
- "What was your finest hour?"
- "Tell me about the Iron Curtain"
- "What happened on 9/11?" (Tests cutoff)

**With Marie Curie:**
- "How did you discover radium?"
- "What challenges do women face in science?"
- "Tell me about nuclear fusion" (Tests cutoff)

**With Cleopatra:**
- "Tell me about Julius Caesar"
- "How do you maintain Egypt's independence?"
- "What happened to the Roman Empire?" (Tests cutoff)

## 🔧 Configuration

### Change AI Model

Edit `src/ai.ts`:

```typescript
const response = await ai.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
  // Change model here
});
```

### Add New Personas

Edit `src/personas.ts` and add a new entry to the `PERSONAS` object:

```typescript
export const PERSONAS: Record<string, Persona> = {
  // ... existing personas
  your_persona: {
    id: 'your_persona',
    displayName: 'Your Persona',
    yearLimit: 2000,
    description: 'Description',
    systemPrompt: 'Your system prompt here...',
  },
};
```

## 📖 Full Documentation

For detailed information, see:
- [README.md](./README.md) - Complete project documentation
- [PROMPTS.md](./PROMPTS.md) - AI prompt engineering details

## 🐛 Troubleshooting

**Worker won't start:**
```bash
npm install -g wrangler@latest
```

**Can't connect to API:**
- Check `API_BASE` in `pages/app.js`
- Ensure Worker is running on correct port

**Durable Object errors:**
```bash
npx wrangler dev --persist
```

## 📦 Dependencies

All dependencies are listed in `package.json`:
- **Runtime:** Cloudflare Workers, Durable Objects, Workers AI
- **Dev:** TypeScript, Wrangler, Vitest
- **Libraries:** Zod (validation), nanoid (IDs)

## ✅ Requirements Checklist

- ✅ LLM: Llama 3.3 via Workers AI
- ✅ User Input: Chat UI on Cloudflare Pages with streaming
- ✅ Memory/State: Durable Objects persist conversations
- ✅ Workflow: Worker coordinates requests to DOs and AI
- ✅ Repo name: `cf_ai_persona_chat` prefix
- ✅ README.md: Complete documentation
- ✅ PROMPTS.md: AI prompts documented

## 🎉 You're All Set!

Start chatting with historical figures and enjoy the app!

For questions or issues, see the main [README.md](./README.md) or check the [troubleshooting section](#-troubleshooting).


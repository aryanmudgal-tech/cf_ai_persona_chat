# Deployment Checklist

Use this checklist before deploying to production or submitting to Cloudflare.

## ✅ Pre-Deployment Checklist

### Repository Setup
- [ ] Repository name is `cf_ai_persona_chat` (with underscore)
- [ ] All files committed to Git
- [ ] `.gitignore` properly configured
- [ ] Repository is public (or private if instructed)

### Documentation
- [ ] README.md exists and is comprehensive
- [ ] PROMPTS.md includes all AI prompts with examples
- [ ] QUICKSTART.md provides rapid setup instructions
- [ ] PROJECT_SUMMARY.md documents requirement compliance
- [ ] LICENSE file is present

### Code Quality
- [ ] TypeScript compiles without errors: `npx tsc --noEmit`
- [ ] No linter errors
- [ ] All tests pass: `npm test`
- [ ] Code is formatted: `npm run format`

### Cloudflare Configuration
- [ ] `wrangler.toml` has correct project name
- [ ] Durable Objects binding configured
- [ ] Workers AI binding configured
- [ ] Compatibility date is current

### Testing
- [ ] Local development works: `npm run dev`
- [ ] All personas load correctly
- [ ] Chat streaming works
- [ ] Session persistence works (refresh test)
- [ ] Error handling works (test with invalid inputs)
- [ ] Rate limiting tested (20 requests/min)

## 🚀 Deployment Steps

### Step 1: Login to Cloudflare

```bash
npx wrangler login
```

Expected: Browser opens for authentication

### Step 2: Deploy Worker

```bash
npm run deploy:worker
# or
npx wrangler deploy
```

Expected output:
```
✨ Built successfully
✨ Deployed to https://cf_ai_persona_chat.<your-subdomain>.workers.dev
```

### Step 3: Test Worker API

```bash
curl https://cf_ai_persona_chat.<your-subdomain>.workers.dev/api/personas
```

Expected: JSON response with personas list

### Step 4: Deploy Pages

```bash
npm run deploy:pages
# or
npx wrangler pages deploy ./pages
```

Expected output:
```
✨ Deploying to Cloudflare Pages
✨ Deployed to https://cf_ai_persona_chat.pages.dev
```

### Step 5: Update Frontend API URL

Edit `pages/app.js` (line 6):

```javascript
const API_BASE = 'https://cf_ai_persona_chat.<your-subdomain>.workers.dev';
```

Then redeploy Pages:

```bash
npm run deploy:pages
```

### Step 6: Test Production

1. Open deployed Pages URL: `https://cf_ai_persona_chat.pages.dev`
2. Select a persona
3. Send a test message
4. Verify streaming works
5. Test knowledge cutoff (ask about future events)
6. Refresh page and verify history persists

## 🔍 Post-Deployment Verification

### Functional Tests
- [ ] Pages site loads without errors
- [ ] Personas dropdown populates
- [ ] Can select different personas
- [ ] Messages send successfully
- [ ] Responses stream in real-time
- [ ] Knowledge cutoff is enforced
- [ ] Conversation persists on refresh
- [ ] Reset button clears history
- [ ] Error messages display for failures

### Browser Console Check
- [ ] No JavaScript errors in console
- [ ] Network requests succeed (check DevTools)
- [ ] SSE connection established
- [ ] Cookies set correctly

### API Health Check
- [ ] `/health` endpoint returns 200
- [ ] `/api/personas` returns persona list
- [ ] Rate limiting works (test 20+ rapid requests)

## 📊 Monitoring

After deployment, monitor:

1. **Worker Logs**: `npx wrangler tail`
2. **Analytics**: Check Cloudflare dashboard
3. **Errors**: Monitor error rates
4. **Response Times**: Check latency

## 🐛 Common Issues

### Issue: Worker fails to deploy

**Solution**: 
```bash
npx wrangler whoami  # Verify login
npm install -g wrangler@latest  # Update Wrangler
```

### Issue: Durable Objects error

**Solution**: Ensure migrations are in `wrangler.toml`:
```toml
[[migrations]]
tag = "v1"
new_classes = ["ConversationDO"]
```

### Issue: Workers AI quota exceeded

**Solution**: Cloudflare Workers AI has limits on free tier. Check your plan.

### Issue: CORS errors

**Solution**: Verify `API_BASE` in `pages/app.js` matches your Worker URL.

### Issue: Streaming not working

**Solution**: Check that response `Content-Type` is `text/event-stream` in Network tab.

## 📦 GitHub Repository Setup

### Before Publishing

1. **Initialize Git** (if not done):
```bash
git init
git add .
git commit -m "Initial commit: cf_ai_persona_chat"
```

2. **Create GitHub repo** named `cf_ai_persona_chat`

3. **Push to GitHub**:
```bash
git remote add origin https://github.com/YOUR_USERNAME/cf_ai_persona_chat.git
git branch -M main
git push -u origin main
```

4. **Verify repository**:
   - [ ] Repo name starts with `cf_ai_`
   - [ ] README.md displays correctly
   - [ ] PROMPTS.md is accessible
   - [ ] All files are present

### Repository Settings

- [ ] Add description: "AI-powered historical persona chat using Cloudflare Workers AI, Durable Objects, and Pages"
- [ ] Add topics: `cloudflare`, `workers-ai`, `durable-objects`, `typescript`, `ai`, `llama`
- [ ] Ensure repo is public (or as instructed)

## ✅ Final Submission Checklist

Before submitting to Cloudflare:

- [ ] Repository URL is ready: `https://github.com/YOUR_USERNAME/cf_ai_persona_chat`
- [ ] README.md includes running instructions
- [ ] PROMPTS.md documents all AI prompts
- [ ] Deployed app is accessible (optional but impressive)
- [ ] All requirements are met (LLM, UI, Memory, Workflow)
- [ ] Project name starts with `cf_ai_`

## 🎉 Ready to Submit!

If all items are checked, you're ready to submit your repository URL to Cloudflare.

**Good luck!** 🚀


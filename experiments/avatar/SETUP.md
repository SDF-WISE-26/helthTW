# Setup: keys and first run

The proof of concept needs two keys. Both stay on your laptop: they go into git-ignored `.env` files, never into git, the browser or a chat.

| What                      | File                          | Variables                                  |
| ------------------------- | ----------------------------- | ------------------------------------------ |
| Azure Speech (voice)      | `experiments/avatar/poc/.env` | `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`  |
| LLM (the lantern's reply) | `apps/backend/.env`           | `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` |

Without keys, `node scripts/fake-server.mjs` runs the page with a fixed answer.

## 1. Azure Speech key

1. **Account:** open https://azure.microsoft.com/free/students and sign in with your HTW address. "Azure for Students" needs no credit card. You're done when the portal (portal.azure.com) shows the subscription "Azure for Students".
2. **Speech resource:** in the portal search, open **Speech services** (not "Azure AI services"), then **+ Create**:
   - **Subscription:** Azure for Students
   - **Resource group:** new, e.g. `helthtw-avatar-poc` (delete it to remove everything later)
   - **Region:** Germany West Central, or West Europe (keeps audio in the EU)
   - **Name:** any free name, e.g. `helthtw-avatar-speech-<initials>`
   - **Pricing tier:** Free F0 (500,000 characters a month)
3. **Review + create**, wait for "Your deployment is complete", then **Go to resource**.
4. **Key:** left menu **Resource Management → Keys and Endpoint**. Copy **KEY 1** and note **Location/Region** (short form, e.g. `germanywestcentral`).
5. **Into the file:** create `experiments/avatar/poc/.env` with these two lines, no quotes or spaces:

   ```
   AZURE_SPEECH_KEY=your-key-1
   AZURE_SPEECH_REGION=germanywestcentral
   ```

## 2. LLM key

Use the same three settings as the app's backend. Either ask the team for its values, or create your own free Gemini key:

1. Open https://aistudio.google.com/apikey, sign in with a Google account, **Create API key** (in a new project if asked). Keys start with `AIza…` or `AQ…`.
2. Add three lines at the end of `apps/backend/.env` (no `/` at the end of the URL):

   ```
   LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
   LLM_API_KEY=your-gemini-key
   LLM_MODEL=gemini-3.5-flash-lite
   ```

   `gemini-3.5-flash-lite` answers in about 1 s. `gemini-3.5-flash` thinks first and takes 7–34 s, too slow for talking. `gemini-2.5-flash` is no longer offered to new keys.

**Free tier:** Google may use what you send to train its models. Only type made-up test messages, nothing real or personal.

## 3. Check and run

From `experiments/avatar/poc/`:

```bash
npm install
```

```bash
npm run smoke
```

Prints mouth-shape timings for four test sentences if the Azure key works. Nothing is played.

```bash
node scripts/chat-cli.mjs
```

Chat with the LLM in the terminal if the LLM key works. An empty line quits.

```bash
npm start
```

Opens the PoC on http://127.0.0.1:5280. A missing variable is reported by name when the server starts.

## If a key leaks

- **Azure:** Keys and Endpoint → **Regenerate Key 1**, then update `poc/.env`.
- **Gemini:** delete the key on https://aistudio.google.com/apikey and create a new one.

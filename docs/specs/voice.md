# Voice

Spoken conversation with the assistant in the chat, see decision `2026-11-13-voice-pipeline-in-backend.md`. Proof of concept, invented scenarios only.

- While the text field is empty, the chat offers voice mode instead of sending.
- The user can interrupt the assistant at any time and end voice mode with one tap.
- A session continues the chat with its last 20 messages (their text only), and spoken turns of both sides appear in the chat as text and are saved to its history, see decision `2026-12-05-voice-turns-in-chat-history.md`.
- The assistant answers about 2 s after the user stops speaking.
- LiveKit only sees random room and participant names. No audio, transcripts or conversation content in logs, no session recording.
- Without LiveKit configured, `POST /api/v1/voice/sessions` answers 503 (`voice_unavailable`) and the chat shows a short error.

## Known weaknesses

- Nothing checks the replies yet, so no real health data (also see the decision's Caution).
- The session route requires an account (`X-Account-Id`), but the device ID is no real auth and there is no rate limit, so every session costs LiveKit, ElevenLabs and LLM usage.

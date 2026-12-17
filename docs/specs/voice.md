# Voice

Spoken conversation with the assistant in the chat, see decision `2026-11-13-voice-pipeline-in-backend.md`. Proof of concept, invented scenarios only.

- While the text field is empty, the chat offers voice mode instead of sending.
- The user can interrupt the assistant at any time and end voice mode with one tap.
- A session continues the open chat with its last 20 messages (their text only), and spoken turns of both sides appear in the chat as text and are saved to its history.
- The assistant answers about 2 s after the user stops speaking.
- Without LiveKit configured, `POST /api/v1/voice/sessions` answers 503 (`voice_unavailable`) and the chat shows a short error.

## Known weaknesses

- Nothing checks the replies yet, so no real health data (also see the decision's Caution).

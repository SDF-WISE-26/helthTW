# Talking lantern PoC: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A stand-alone page where you type German text, an LLM answers with text and a mood, Azure speaks it, and the Rive lantern lip-syncs and shows the mood, with a control panel for every input.

**Architecture:** A local Node server (`127.0.0.1`) calls the LLM, then Azure Speech, and returns `{ reply, mood, audio, visemes, timings }`. The browser plays the audio through WebAudio and drives the Rive view model `Lantern` from a viseme player and an analyser. The pure logic (viseme mapping, weights, reply parsing, SSML, page state) lives in small ES modules that run in both Node and the browser and are unit tested.

**Tech stack:** Node 24 (`node:http`, `node:util` `parseEnv`, global `fetch`), `microsoft-cognitiveservices-speech-sdk`, `@rive-app/canvas-single` 2.57.0, Rive CLI 1.12.0 (RML), tests with `vite-plus/test` run by `vp test`.

**Spec:** [`DESIGN.md`](DESIGN.md). Read it before any task; the plan only adds the decisions the spec leaves open.

## Global constraints

- Everything lives in `experiments/avatar/`. Branch `experiment/avatar`, never merged to `main`. Nothing in `apps/` or `packages/` changes.
- `poc/` has its own `package.json`, installed with `npm install` inside `poc/` (it is outside the pnpm workspace).
- The server binds to `127.0.0.1` only, port `5280`.
- No API keys in the browser or in git. `poc/.env` (`AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`) is already ignored by the root `.gitignore` (`.env`). The LLM settings (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`) are read from `apps/backend/.env` by the server. Agents never open either `.env` file; the server parses them with `parseEnv`.
- No chat content (user text, replies, SSML) in any log, error message or file. Log only status, timings and error kinds.
- No sound without a click. Every automated browser check uses `?mute=1`, which routes audio through a GainNode set to 0 so nothing is audible.
- View model contract, exactly: `Lantern` with `state` enum `idle|listening|thinking|speaking`, `mood` enum `neutral|warm|concerned`, numbers `mouthA`…`mouthH`, `mouthX` (0–100), `voice` (0–100).
- Mouth shapes X, A–H and the Azure ID → shape table are copied verbatim from DESIGN.md.
- Crossfade between shapes: 60 ms. Shapes shorter than 40 ms are merged into a neighbour.
- Voices offered: `de-DE-SeraphinaMultilingualNeural` (default), `de-DE-KatjaNeural`, `de-DE-ConradNeural`.
- Test sentences, exactly: "Schön, dass du da bist.", "Über München fliegen Möwen.", "Pfeif auf die Pflicht.", "Ich höre dir zu."
- Commits: Conventional Commits with scope `avatar`, e.g. `feat(avatar): add viseme player`. Subject line only, no trailers. Before every commit, show the user the diff and wait for their OK. The pre-commit hook runs `vp check --fix` and `secretlint` on staged files; fix what it reports.
- Movement stays slow and small (anti-goal: emotional hook). No bounce, no overshoot easing.

## Review focus

1. **The LLM answers with something other than clean JSON** (code fences, text around it, an unknown mood, no JSON at all). Expected: the reply is still spoken; mood falls back to `neutral`; with no JSON at all, the whole text is the reply. Pinned in Task 2.
2. **Azure fails** (wrong key, wrong region, network down). Expected: the page shows the reply text and a short error, the lantern goes back to `idle` and doesn't stay stuck in `thinking`. Pinned in Task 4 (server returns the reply with `error: "tts"`) and Task 6 (page check).
3. **Text that breaks SSML** (`&`, `<`, `"`, emoji) in the user text or the reply. Expected: it is spoken normally, no Azure error. Pinned in Task 3.
4. **Empty, whitespace-only or very long input.** Expected: the server answers 400 for empty, and for more than 500 characters; the page doesn't send empty text. Pinned in Task 4.
5. **No visemes or visemes past the end of the audio** (a reply of only punctuation, a late event). Expected: the mouth rests on X, no exception. Pinned in Task 1.

---

### Task 1: Lip-sync core

**Files:**

- Create: `poc/src/visemes.mjs`
- Test: `poc/src/visemes.test.mjs`

**Interfaces:**

- Produces:
  - `SHAPES: readonly ["X","A","B","C","D","E","F","G","H"]`
  - `shapeForViseme(id: number): Shape` (unknown IDs → `"B"`)
  - `buildTimeline(events: {id: number, ms: number}[], durationMs: number): {shape: Shape, start: number, end: number}[]` — sorted by `ms`, consecutive equal shapes joined, segments under 40 ms merged into the previous segment (into the next one if it is first), last segment ends at `durationMs`, events at or after `durationMs` dropped, ends with an `X` segment if the last event isn't silence.
  - `weightsAt(timeline, tMs: number, fadeMs = 60): Record<"mouthA"|…|"mouthH"|"mouthX", number>` — integers summing to 100. During the first `fadeMs` of a segment, linear crossfade from the previous segment's shape. Outside the timeline or with an empty timeline: `mouthX: 100`.

- [ ] **Step 1: Write the failing tests** (`import { describe, expect, it } from "vite-plus/test"`)
  - `shapeForViseme` maps every row of the DESIGN.md table: `0→X`, `1,4,6→C`, `2,9,11→D`, `3,8,10→E`, `7→F`, `16→F`, `5,12,13,15,17,19,20→B`, `14→H`, `18→G`, `21→A`; `99→B`.
  - `buildTimeline([{id:21,ms:0},{id:2,ms:100},{id:2,ms:150},{id:0,ms:300}], 400)` equals `[{shape:"A",start:0,end:100},{shape:"D",start:100,end:300},{shape:"X",start:300,end:400}]`.
  - A 20 ms segment between two others is merged: `[{id:21,ms:0},{id:14,ms:100},{id:2,ms:120}]`, 300 → no `H` segment, `A` ends at 120.
  - Review focus 5: `buildTimeline([], 500)` is `[]`; `weightsAt([], 100)` is `{mouthX:100, others 0}`; an event at `ms: 900` with `durationMs: 500` is dropped.
  - `weightsAt(tl, 130)` for `A` 0–100 then `D` 100–300: `mouthA` 50, `mouthD` 50 (30 ms into a 60 ms fade); at 200: `mouthD` 100. Every result sums to 100.
- [ ] **Step 2: Run** `vp test experiments/avatar/poc/src/visemes.test.mjs` — expected: FAIL, module not found.
- [ ] **Step 3: Implement** the three functions and `SHAPES` in `poc/src/visemes.mjs` with no imports (it must load in the browser as-is).
- [ ] **Step 4: Run** the same command — expected: PASS.
- [ ] **Step 5: Commit** after the user's OK on the diff: `feat(avatar): add viseme timeline and mouth weights`

### Task 2: LLM call and reply parsing

**Files:**

- Create: `poc/src/llm.mjs`
- Test: `poc/src/llm.test.mjs`

**Interfaces:**

- Produces:
  - `MOODS: readonly ["neutral","warm","concerned"]`
  - `SYSTEM_PROMPT: string` — German. Sections 1–4 of `apps/backend/src/modules/ai-chat/prompt/chat.system-prompt.ts`, adapted (copy the text, don't import it): section 4 ends with the no-material fallback from section 5 ("Wenn nichts passt: …") instead of pointing to section 7; no mention of `show_material`, items or contacts. Then a short section: answer in 1–3 short spoken sentences, no lists, no markdown, no emoji; answer only as JSON `{"reply": "...", "mood": "neutral|warm|concerned"}`, with one line each on when to use which mood (`concerned`: the person describes something heavy; `warm`: thanks, relief, a good moment; `neutral`: everything else).
  - `parseReply(text: string): {reply: string, mood: Mood}` — strips code fences, takes the first `{…}` block, parses it; unknown or missing mood → `neutral`; no parsable JSON → `{reply: text.trim(), mood: "neutral"}`; an empty reply → throws `Error("empty reply")`.
  - `askLlm({history, text, env, fetchImpl = fetch}): Promise<{reply, mood}>` — `history` is `{role: "user"|"assistant", content: string}[]`. POST `${env.LLM_BASE_URL}/chat/completions` with `Authorization: Bearer ${env.LLM_API_KEY}`, `model: env.LLM_MODEL`, `messages: [system, ...history, user]`, `temperature: 0.4`, `response_format: {type: "json_object"}`. If the response is 400, retry once without `response_format`. Other non-2xx → throws `Error("llm <status>")` (status only, no body).

- [ ] **Step 1: Write the failing tests**
  - Review focus 1: `parseReply('{"reply":"Hallo.","mood":"warm"}')` → `{reply:"Hallo.", mood:"warm"}`; the same inside a ` ```json ` fence → same; `'Klar: {"reply":"Ok.","mood":"sad"}'` → mood `neutral`; `"Einfach Text."` → `{reply:"Einfach Text.", mood:"neutral"}`; `'{"reply":"","mood":"warm"}'` throws.
  - `askLlm` with a fake `fetchImpl` records the request: URL ends in `/chat/completions`, body has the system prompt first, the history, then the user text last, and `response_format`.
  - A fake that answers 400 first and 200 second → two calls, the second body has no `response_format`, result parsed.
  - A fake answering 500 with body `"secret stuff"` → rejects with message `"llm 500"`, not containing `secret`.
  - `SYSTEM_PROMPT` contains `"Keine Diagnosen"`, `"nicht deine Schuld"`, `"mood"`, and does not contain `"show_material"`.
- [ ] **Step 2: Run** `vp test experiments/avatar/poc/src/llm.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement** `poc/src/llm.mjs`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** after OK: `feat(avatar): add llm call with mood`

### Task 3: Azure speech with visemes

**Files:**

- Create: `poc/package.json`, `poc/src/tts.mjs`, `poc/scripts/tts-smoke.mjs`
- Test: `poc/src/tts.test.mjs`

**Interfaces:**

- Produces:
  - `VOICES: readonly string[]` (the three voices, default first)
  - `buildSsml(text: string, voice: string): string` — `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="de-DE"><voice name="…"><prosody rate="-8%">…</prosody></voice></speak>`, text XML-escaped (`& < > " '`). Unknown voice → throws.
  - `synthesize({text, voice, key, region, sdk}): Promise<{audio: Buffer, visemes: {id: number, ms: number}[], durationMs: number}>` — `sdk` is the imported `microsoft-cognitiveservices-speech-sdk` (injected so tests can fake it). Output format `Audio24Khz48KBitRateMonoMp3`, no audio config (in-memory result). Collect `visemeReceived` events: `id = e.visemeId`, `ms = Math.round(e.audioOffset / 10000)`. `durationMs` from `result.audioDuration / 10000`. Reject with `Error("tts <reason>")` when the result isn't `SynthesizingAudioCompleted`; never include the text. Close the synthesizer in all cases.

`package.json`: `"private": true`, `"type": "module"`, dependencies `microsoft-cognitiveservices-speech-sdk` (latest) and `@rive-app/canvas-single` `2.57.0`, scripts `"start": "node server.mjs"` and `"smoke": "node scripts/tts-smoke.mjs"`.

- [ ] **Step 1: Write the failing tests**
  - Review focus 3: `buildSsml('Tom & Jerry <3 "hi"', VOICES[0])` contains `Tom &amp; Jerry &lt;3 &quot;hi&quot;`, and parses as XML (check with a regex that no raw `&` is followed by a space); `buildSsml("x", "en-US-Foo")` throws.
  - `synthesize` with a fake `sdk` whose synthesizer fires two `visemeReceived` events (`visemeId 21, audioOffset 0`; `visemeId 2, audioOffset 1_000_000`) and resolves `{reason: Completed, audioData: ArrayBuffer(4), audioDuration: 5_000_000}` → `visemes` `[{id:21,ms:0},{id:2,ms:100}]`, `durationMs` 500, `audio.length` 4, `close` called.
  - A fake resolving with `reason: Canceled` → rejects, message starts with `tts`, `close` called.
- [ ] **Step 2: Run** `vp test experiments/avatar/poc/src/tts.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement** `poc/src/tts.mjs` and `package.json`; run `npm install` in `poc/`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Write `scripts/tts-smoke.mjs`:** loads `poc/.env` with `parseEnv`, synthesizes the four test sentences with the default voice, prints per sentence the viseme IDs with their ms, and the audio length. No audio is played or saved. It needs the user's Azure key, so it is run in Task 7.
- [ ] **Step 6: Commit** after OK: `feat(avatar): add azure speech with visemes`

### Task 4: Local server

**Files:**

- Create: `poc/server.mjs` (entry: loads env, wires the real deps, listens), `poc/src/app-server.mjs` (the handler, testable)
- Test: `poc/src/app-server.test.mjs`

**Interfaces:**

- Consumes: `askLlm` (Task 2), `synthesize`, `VOICES` (Task 3).
- Produces: `createApp({ask, speak, root}): http.Server` where `ask({history, text}) → {reply, mood}` and `speak({text, voice}) → {audio, visemes, durationMs}`.
  - `GET /` → `poc/index.html`; `GET /<file>` serves files under `root` for `.html .js .mjs .riv .wasm .css` only, rejects `..`; `GET /vendor/rive.js` → `node_modules/@rive-app/canvas-single/rive.js`.
  - `POST /api/say` with JSON `{text: string, voice?: string, speakOnly?: boolean}`. Trims `text`. Empty or over 500 characters → 400 `{error: "text"}`. With `speakOnly`, the LLM is skipped: `reply = text`, `mood = "neutral"`. Otherwise `ask` with the in-memory history (last 6 messages), then push both turns.
    - Success → 200 `{reply, mood, audio: <base64>, visemes, durationMs, timings: {llmMs, ttsMs, totalMs}}`.
    - `ask` throws → 502 `{error: "llm"}`.
    - `speak` throws → 502 `{error: "tts", reply, mood, timings}` (review focus 2: the text still reaches the page).
  - `POST /api/reset` clears the history → 204.
  - The only log line per request: method, path, status, `totalMs`.
- `server.mjs`: reads `poc/.env` and `../../apps/backend/.env` with `readFileSync` + `parseEnv`; if a variable is missing, exits with `Missing <NAME> in <file>` (name only, never a value); listens on `127.0.0.1:5280` and prints the URL.

- [ ] **Step 1: Write the failing tests** — start `createApp` with fake `ask`/`speak` on port 0, call it with `fetch`:
  - `/api/say` `{text:"Hallo"}` → 200, `audio` is base64 of the fake bytes, `timings.totalMs` is a number, `ask` saw `text: "Hallo"`.
  - Second call → `ask` saw history of 2; after 4 calls history passed is 6 long; `/api/reset` → 204 and the next history is empty.
  - `speakOnly: true` → `ask` not called, `reply` equals the text.
  - Review focus 4: `{text:"   "}` → 400; 501 characters → 400; 500 → 200.
  - Review focus 2: `speak` throws → 502 with `error: "tts"` and the `reply`.
  - `GET /../package.json` → 404; `GET /index.html` → 200 (use a temp `root` with a stub file).
  - A spy on `console.log` sees no request text during these calls.
- [ ] **Step 2: Run** `vp test experiments/avatar/poc/src/app-server.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement** `poc/src/app-server.mjs` and `poc/server.mjs`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Run** `vp check experiments/avatar` and fix findings.
- [ ] **Step 6: Commit** after OK: `feat(avatar): add local poc server`

### Task 5: The lantern in Rive

**Files:**

- Create: `rive/rive.yaml` (`name: lantern`, logs under `build/`), `rive/scene.rml`, `poc/lantern.riv` (published output, committed), `poc/rive-check.html`, `.gitignore` (in `experiments/avatar/`, containing `rive/build/`)

**Interfaces:**

- Produces: `poc/lantern.riv` with artboard `Lantern` (400 × 400), state machine `Lantern`, view model `Lantern` exactly as in Global constraints, default instance exported. Later tasks load it with `new rive.Rive({src: "lantern.riv", artboard: "Lantern", stateMachines: "Lantern", autoBind: true, canvas})` and write `r.viewModelInstance.enum("state").value`, `.number("mouthA").value`.

Geometry and motion come from `reference/lantern.js` at 2× (its 200 viewBox → the 400 artboard), transparent background (no artboard fill: the page provides it). Values to carry over:

- Breathing: scale (0.985, 1.022) around the base point (200, 352), 3.6 s loop, sine easing.
- Blink: every 4.8 s, eyes to scaleY 0.1 for about 120 ms. Add a second, offset blink in a longer loop so the rhythm isn't perfectly regular.
- Glow: radial halo, radius 172, `#ffd27a` fading to transparent. Opacity per state (from `glowLevel × 2.2`, capped at 1): idle 0.66, listening 0.84, thinking pulses between 0.66 and 0.12 over 1.4 s, speaking 0.66 + `voice` × 0.34 / 100. Concerned mood multiplies it down to 0.35.
- Listening: tilt −5° around (200, 352), eyes 1.06× taller, brows up 6.
- Thinking: eyes and highlights move (+5, −6), right brow up 8–10.
- Moods (resting mouth X and face): `neutral` = reference `rest`; `concerned` = reference `concern` (brows inner up 8, outer down 4, eyes 0.88×, cheeks 0.12, mouth curve down); `warm` = cheeks 0.55, slightly wider smile, eyes 0.96× (a soft smile, nothing bigger).
- Mouth: two drawings as in DESIGN.md. The resting stroke (X) is keyed by the mood layer. The speaking fill has one key pose per shape A–H, blended by a BlendStateDirect on `mouthA`…`mouthH`; its opacity follows their sum, the stroke's follows `mouthX`. Starting poses (reference units, before 2×): A flat closed line 16 wide; B 18×6 with a teeth strip; C 22×9; D 22×16 = reference `talk`; E 13×15 = reference `o`; F 9×9 round; G 18×7 with top teeth over the lower lip; H 18×12 with the tongue raised.
- Transitions between states and moods: 250–400 ms, ease in-out. Rules from the spike: no AnyState transitions for conditions that stay true, pairwise transitions for enums.

`rive-check.html` loads `vendor/rive.js` and `lantern.riv`, applies query parameters to the view model (`?state=thinking&mood=warm&mouthE=100&bg=dark`), and draws on a 400 × 400 canvas. It plays no audio.

- [ ] **Step 1: Write the scene** in `rive/scene.rml`, starting from the spike's structure (scratchpad `spike/scene.rml`): view model, artboard, layers.
- [ ] **Step 2: Verify:** `cd experiments/avatar/rive && rive . --verify` — expected: no problems in `build/problems.log`.
- [ ] **Step 3: Publish:** `rive . --publish --output-dir=../poc` — expected: `poc/lantern.riv` exists.
- [ ] **Step 4: Visual check** through the server (Task 4) or a static server via `.claude/launch.json`: screenshot `rive-check.html` for each `state`, each `mood`, each mouth shape at 100, light and dark, and compare with `reference/lantern3.html`. Expected: same look as the reference; no console errors; each property changes the drawing. Show the user the screenshots.
- [ ] **Step 5: Commit** after the user's OK on the look and the diff: `feat(avatar): add rive lantern`

### Task 6: The page

**Files:**

- Create: `poc/index.html`, `poc/app.js`, `poc/src/page-state.mjs`
- Test: `poc/src/page-state.test.mjs`

**Interfaces:**

- Consumes: `lantern.riv` (Task 5), `/api/say` and `/api/reset` (Task 4), `buildTimeline`, `weightsAt`, `SHAPES`, `shapeForViseme` (Task 1).
- Produces: `pageState({focused, hasText, waiting, playing}): "idle"|"listening"|"thinking"|"speaking"` — priority `playing` → speaking, `waiting` → thinking, `focused || hasText` → listening, else idle.

Page behaviour (the layout is the builder's call within DESIGN.md "The page"):

- Lantern left, on `#f3f5f1`; a switch changes the background to `#121713`. Panel right.
- Mode switch "Manuell" / "Live". In Manuell every control writes to the view model. In Live the chain writes, and the controls mirror the values every frame (they are disabled for input).
- Chat box: text field, "Senden" (disabled while empty, waiting or speaking), the last reply, `LLM … ms · Azure … ms · gesamt … ms`, and a "Verlauf löschen" button that calls `/api/reset`.
- Voice picker with the three voices. Test sentence buttons send `speakOnly: true`.
- On "Senden": create or resume the `AudioContext` inside the click handler; decode the base64 mp3; source → analyser → gain → destination, gain 1, or 0 with `?mute=1`. Each frame while playing: `t = (ctx.currentTime − startTime) × 1000`; write `weightsAt(timeline, t)` to the mouth numbers; `voice` from the analyser RMS with the spike's mapping `clamp((rms − 0.02) × 4.5) × 100`, smoothed (attack 40 ms, release 120 ms). On end: mouth back to `mouthX: 100`, `voice` 0, state from `pageState`.
- `mood` is set when the reply arrives, before audio starts, and stays until the next reply.
- On `error: "tts"`: show the reply text and "Sprachausgabe fehlgeschlagen", state back from `pageState` (review focus 2). On `error: "llm"` or a network error: "Antwort fehlgeschlagen", same.
- Viseme strip: one block per timeline segment, width proportional to its duration, labelled with shape and Azure ID; a marker follows `t`.

- [ ] **Step 1: Write the failing test** for `pageState`: the four inputs, all 16 combinations, against the priority above.
- [ ] **Step 2: Run** `vp test experiments/avatar/poc/src/page-state.test.mjs` — expected: FAIL.
- [ ] **Step 3: Implement** `page-state.mjs`, then `index.html` and `app.js`.
- [ ] **Step 4: Run** the test — expected: PASS.
- [ ] **Step 5: Browser check, silent, without Azure.** Write `poc/scripts/fake-server.mjs`: it runs `createApp` with a fake `ask` (fixed German reply, mood `concerned`) and a fake `speak` that returns a WAV made once with macOS `say -v Anna --file-format=WAVE --data-format=LEI16@24000 -o <scratch file>` and a hand-written viseme list for that sentence; `FAIL_TTS=1` makes `speak` throw. Start it, open `http://127.0.0.1:5280/?mute=1`. Check:
  - typing switches the lantern to listening, clicking Senden to thinking, then speaking with moving mouth sliders and strip marker, then idle;
  - Manuell mode: every button and slider changes the lantern;
  - with `FAIL_TTS=1`: the reply text and the error show, the lantern returns to idle;
  - no console errors.
    Take screenshots of idle, thinking and speaking for the user.
- [ ] **Step 6: Commit** after OK: `feat(avatar): add poc page with control panel`

### Task 7: End to end with the real services

**Files:**

- Modify: `DESIGN.md` (add a "Findings" section at the end)

- [ ] **Step 1 (user): Azure setup.** Guide the user one step at a time: Azure for Students, a Speech resource in `germanywestcentral` or `westeurope`, free tier F0, then put `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` into `poc/.env`. The agent never reads the key.
- [ ] **Step 2: Smoke test:** `cd experiments/avatar/poc && npm run smoke`. Expected: viseme lists for the four sentences. Record whether ü and ö arrive as ID 7 or 4. If they arrive as 4, add a rule (in `visemes.mjs`, with a test) that uses the text and note it in DESIGN.md.
- [ ] **Step 3: Silent chain check:** `npm start`, open `/?mute=1`, send three German messages: a neutral question, a hard call ("Hatte heute einen schweren Einsatz mit einem Kind."), and a thank-you. Expected: replies in German, 1–3 sentences, moods `neutral`/`concerned`/`warm`, mouth and strip move, timings shown. Record the three timings.
- [ ] **Step 4 (user): Listening test.** The user opens `http://127.0.0.1:5280/` without `?mute=1` and listens: lip sync against the test sentences (closes on m/b/p, rounds on o/u/ü/sch, opens on a), the glow following the voice, and whether anything feels over the top. Tune the crossfade, the ID mapping and the poses from their notes.
- [ ] **Step 5: Write "Findings"** in DESIGN.md: measured timings (median of the runs), the ü/ö result, changes to the contract or mapping, and the user's verdict on each success criterion.
- [ ] **Step 6: Commit** after OK: `docs(avatar): record poc findings`

# Avatar proof of concept: the talking lantern

Status: approved, findings recorded · Branch: `experiment/avatar` (never merges to `main`) · 2026-12-03

## Intent

The chat bot should get a face: a small character that makes the conversation feel more personal and more real, without pulling people in emotionally. The users are emergency responders (ambulance, fire, police), often right after a hard call. The bot's tone is calm, warm, direct and "reliable rather than forced-nice" (see `apps/backend/src/modules/ai-chat/prompt/chat.system-prompt.ts`). The character has to act the same way.

This proof of concept answers three questions before anything goes into the website:

1. Does the chosen character work when it actually talks: lip sync in German, states and moods?
2. What do its controls look like? These controls are the interface the website will use later.
3. How does it connect to the LLM and to speech, end to end?

## Goals

- **The lantern as a Rive file,** with every state, mood and mouth shape the proof of concept needs.
- **A control panel** that shows every input of the lantern and lets you set it by hand.
- **One working chain:**
  1. You type a message in German.
  2. The LLM answers with text and a mood.
  3. Azure speaks the answer in German.
  4. The lantern moves its mouth in sync and shows the mood.
- **A written input contract** that the website integration can build on later.

## Non-goals

- Putting it into the app's website (`apps/frontend`). That comes later, built on the contract from this proof of concept.
- Voice input (speech to text). Typing is enough for now.
- Production concerns: auth, rate limits, mobile layout, offline use.
- Paying for Rive to remove the free plan's splash screen.

## Anti-goals (failure even if it technically works)

- **Sound that starts by itself.** Audio plays only after a click.
- **An emotional hook.** No attention-seeking motion, no begging, no guilt, no big celebrations. Movement stays slow and small.
- **Leaked keys.** No API keys in the browser and none in git.
- **Logged conversations.** No chat content in logs, following `docs/specs/backend.md`.

## Decided

- **Character:** the lantern "A1 with the four dots", final look in `reference/lantern.js` (copied from the sketches).
  - The frame is aubergine `#3a2f4f`, with a darker underside `#2a2140`.
  - The glass is a warm gradient from `#fff5cf` to `#ffbb52`, with a light shadow on the right.
  - It has a handle with a knob, and a stand with four light lilac dots (`#9a89c0`).
  - The face is on the glass: dark eyes with two highlights, brows, cheeks and a mouth.
  - A soft halo fades out around the lantern, so it glows properly on light and dark backgrounds.
- **2D, built in Rive.** The `.riv` file plays in the browser through the Rive web runtime and is driven through view-model data binding.
- **The LLM is the provider the backend already uses:** the OpenAI-compatible `LLM_BASE_URL`, `LLM_API_KEY` and `LLM_MODEL` from `apps/backend/.env`.
- **The speech service is Azure Speech,** with a German neural voice and viseme events.
- **Stand-alone:** the proof of concept is not built into the website.

## Approaches considered

1. **Full chain in the app's chat:** visemes from German text rules while the reply streams, and a backend change for the mood. Rejected for now: the website integration is explicitly later.
2. **States only, with a generic mouth flap:** rejected, because it tests neither German lip sync nor moods.
3. **Stand-alone proof of concept with LLM, Azure speech and a control panel (chosen).** It tests the open questions without touching the app.

For speech, the options were Azure, ElevenLabs and Piper.

- **Azure (chosen):** it sends a viseme ID and its timing for every sound, so we write the least lip-sync code of our own. It can run in an EU region, and the free tier allows 500,000 characters a month.
- **ElevenLabs:** it only sends the timing of each letter, so we'd need our own German letter-to-mouth rules. Its servers are mostly in the US.
- **Piper:** a local voice with no account, but German sounds robotic and it takes more setup.

## The lantern's input contract

These are the controls, defined as the Rive view model `Lantern`. The website will set the same properties later.

| Property                      | Type         | Values                                      | Who sets it in the proof of concept                                                                                                                    |
| ----------------------------- | ------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `state`                       | enum         | `idle`, `listening`, `thinking`, `speaking` | The page: `listening` while the input has focus or has text, `thinking` while waiting for the LLM and Azure, `speaking` during audio, otherwise `idle` |
| `mood`                        | enum         | `neutral`, `warm`, `concerned`              | Comes from the LLM's answer                                                                                                                            |
| `mouthA` … `mouthH`, `mouthX` | number 0–100 | weight of each mouth shape (table below)    | The viseme player; they normally add up to 100                                                                                                         |
| `voice`                       | number 0–100 | loudness of the speech right now            | The audio analyser while speaking; it makes the glow brighten with the voice                                                                           |

What Rive does by itself:

- breathing;
- blinking at slightly irregular intervals;
- the glow per state: steady while listening, pulsing while thinking, brightening with `voice` while speaking, dimmed while concerned;
- tilting the head while listening;
- looking up while thinking;
- the mood: brows, how far the eyes open, cheeks, and the resting mouth;
- smooth blends between all of the above.

There are no triggers and no other inputs. If something turns out to be missing, add it and document it here.

### Mouth shapes

The mouth uses the 9 standard shapes for 2D lip sync (Preston Blair / Rhubarb naming). That way, any future source that produces these shapes can drive it.

| Shape | Looks like                                   | Sounds                                                    |
| ----- | -------------------------------------------- | --------------------------------------------------------- |
| X     | rest, closed (the curve depends on the mood) | silence                                                   |
| A     | lips pressed together                        | m, b, p                                                   |
| B     | slightly open, teeth                         | most consonants: k, g, t, d, n, s, z, h, and the German r |
| C     | open, wide                                   | e, ä, i                                                   |
| D     | wide open                                    | a                                                         |
| E     | rounded open                                 | o, ö, au                                                  |
| F     | small, pursed                                | u, ü, sch, w                                              |
| G     | top teeth on lower lip                       | f, v, pf (second half)                                    |
| H     | open, tongue up                              | l                                                         |

How Azure viseme IDs map to the shapes, as a starting point to tune by eye and ear:

| Azure ID                  | Sounds (Azure)                      | Shape                                            |
| ------------------------- | ----------------------------------- | ------------------------------------------------ |
| 0                         | silence                             | X                                                |
| 1, 4, 6                   | æ ə ʌ / ɛ ʊ / j i ɪ                 | C                                                |
| 2, 9, 11                  | ɑ / aʊ / aɪ                         | D                                                |
| 3, 8, 10                  | ɔ / o / ɔɪ                          | E                                                |
| 7                         | w u                                 | F                                                |
| 16                        | ʃ tʃ dʒ ʒ                           | F (German "sch" has strong lip rounding)         |
| 5, 12, 13, 15, 17, 19, 20 | ɝ / h / ɹ / s z / ð / d t n / k g ŋ | B (German r has no lip rounding, unlike English) |
| 14                        | l                                   | H                                                |
| 18                        | f v                                 | G                                                |
| 21                        | p b m                               | A                                                |

Check whether Azure's German voices send rounded vowels (ü, ö) as ID 7 or 4. If they arrive as 4, add a rule that looks at the text.

**The viseme player** in the page:

1. It takes Azure's list of `(visemeId, audioOffset)` pairs.
2. While the audio plays, it finds the current viseme from the audio clock.
3. It crossfades the weights from the previous shape to the current one in about 60 ms.
4. Shapes that last under about 40 ms get merged into their neighbours, so the mouth doesn't flicker.

The mouth and the mood both touch the mouth area; the spike showed that two layers keying the same points fight.

- **Proposed solution:** two mouth drawings.
  - The resting mouth (X) is a stroke whose curve the mood layer sets.
  - The speaking mouth (A–H) is a filled shape driven by the weights.
  - The speaking mouth's visibility follows the sum of the A–H weights, and the resting mouth's follows X.
- Another solution is fine if it behaves the same.

## How the chain works

```
browser page                         local server (Node, reads keys from .env files)
────────────                         ────────────────────────────────────────────────
text ──POST /api/say──────────────▶  1. LLM: reply text + mood (JSON)
                                      2. Azure TTS (SSML, German voice):
                                         audio (mp3/wav) + viseme events
     ◀────────── { reply, mood, audio(base64), visemes[] } ──
decode audio → WebAudio → analyser → `voice`
viseme player → mouth weights
mood → `mood`, state machine → `state`
```

- **Azure is called from the server**, using the Speech SDK for Node. The key stays on the server, and the browser needs no Azure SDK.
- **The whole answer is spoken first, then played.** Audio and visemes arrive together, so they can't drift apart. The cost is a short wait, shown as `thinking`. Streaming sentence by sentence is a later improvement. _(My call: the 3-second target is measured and written down, not a pass/fail gate; if it's clearly too slow, streaming becomes the next step.)_
- **Mood from the LLM:**
  - The proof of concept uses its own system prompt built from the production one: role (section 1), tone (section 2), boundaries (section 3) and "no facts of your own" (section 4). So even in a test it gives no diagnoses, prognoses, advice or "it wasn't your fault". _(My call: keep the boundaries even though only the team uses it, because the test inputs are about hard calls.)_
  - There is no `show_material` tool here. Where production would show material, it says it has nothing checked to offer here and encourages talking to a trusted person or a professional, without naming services or numbers. This is the production prompt's own fallback.
  - It answers as JSON `{ "reply": "...", "mood": "neutral|warm|concerned" }`.
  - Replies are kept short (1–3 sentences), because they are spoken.
  - If the provider doesn't support JSON mode, ask for the JSON in the prompt and parse it leniently. If parsing fails, fall back to `neutral`.
- **Short history:** the server keeps the last few turns in memory, only so that the answers make sense. Nothing is written to disk, and nothing is logged.
- **No sound without a click:** the page plays audio only after the user clicks "Senden". A `?mute=1` mode runs everything silently, for automated checks.
- **Local only:** the server listens on `127.0.0.1`, so nobody else on the network can use it. It is a team tool on a dev laptop, not something to host or show to responders yet. _(My call.)_

## The page

One page, two columns:

- **Left: the lantern,** large, on the app's light background (`#f3f5f1`). A switch changes to the dark background (`#121713`).
- **Right: the control panel.**
  - A chat box: a text field and a "Senden" button, the last answer as text, and how long the LLM, Azure and the whole reply took.
  - Every input from the contract: buttons for `state` and `mood`, and sliders for the mouth weights and `voice`. While the lantern speaks, these move live and show what the page is sending.
    - "Manual" mode: you drive everything by hand.
    - "Live" mode: the chain drives it.
  - A viseme strip: the Azure IDs and mouth shapes of the last answer on a timeline, with a marker for the current position.
  - A voice picker with 2–3 German voices, for example `de-DE-SeraphinaMultilingualNeural`, `de-DE-KatjaNeural` and `de-DE-ConradNeural`.
  - A few fixed test sentences that cover the German specifics, for example "Schön, dass du da bist.", "Über München fliegen Möwen.", "Pfeif auf die Pflicht.", "Ich höre dir zu." These can be spoken without calling the LLM, so the lip sync can be tuned against the same text.

## Where things live

```
experiments/avatar/
  DESIGN.md        this file
  SETUP.md         how to create the keys and run the PoC
  rive/            Rive project: rive.yaml, scene.rml (+ AGENTS.md from `rive init` if useful)
  poc/             index.html, app.js, server.mjs, package.json
  reference/       the final sketch (lantern.js, lantern3.html), for the look
```

- **Its own `package.json`:** the `poc/` folder is outside the pnpm workspace, so the experiment doesn't touch the app's dependencies.
- **The exported `.riv` file is committed** (under `poc/`), so the page works without a Rive login.
- **Keys:**
  - The Azure settings go into `experiments/avatar/poc/.env`: `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`, for example `germanywestcentral` or `westeurope`.
  - That `.env` file must be git-ignored; check that.
  - The LLM settings are read from `apps/backend/.env`.
  - How to create both keys: `SETUP.md`.

## Setup the user does

- **An Azure account and a Speech resource** in an EU region (free tier F0).
  - "Azure for Students" works without a credit card.
  - The key and region go into `poc/.env`.
- **Rive:** already logged in. `rive . --publish` writes the `.riv` file, with the free plan's splash screen.

## Success looks like

- **Speed:** you type a German sentence and hear a German answer. The wait is measured and shown, with about 3 seconds as the aim.
- **Lip sync:** the mouth visibly matches the sound. It closes on m/b/p, rounds on o/u/ü/sch, and opens wide on a.
- **States:** you can see listening, thinking and speaking, and the glow brightens with the voice.
- **Mood:** it matches the answer. Telling it about a hard call gives `concerned`, a thank-you gives `warm`.
- **No hook:** in your judgement, nothing feels over the top or too cute in motion.
- **A clear contract:** the control panel makes it obvious what the website will have to send later.

## Left to the builder

- **The Rive internals:** layer layout, timings and easing, and how the resting mouth and the speaking mouth hand over. The rules from the spike still apply:
  - no AnyState transitions for conditions that stay true;
  - blend states for weights;
  - pairwise transitions for enums;
  - check every edit with `rive . --verify`.
- **The exact SSML,** speaking rate and pitch. Calm and slightly slow fits the tone.
- **The server stack:** plain `node:http` or a tiny framework. The Azure SDK is the only dependency the design needs.
- **The audio format.**
- **The exact layout of the control panel.**

## Findings (2026-12-06)

Measured with the real services: Azure Speech (F0, `germanywestcentral`, voice SeraphinaMultilingual) and Gemini through its OpenAI-compatible endpoint.

- **Speed:** 1.8–3.2 s from sending to speech (3 messages, median 2.8 s). LLM 0.7–1.1 s, Azure 1.2–2.1 s. Azure now takes the larger share and grows with the reply length, so streaming sentence by sentence is the lever if it has to get faster.
- **Model:** `gemini-3.5-flash-lite`. `gemini-2.5-flash` is no longer offered to new keys, and `gemini-3.5-flash` took 7–34 s per reply because it thinks first.
- **ü and ö:** Azure's German voices send ö as ID 1 and long ü as ID 4, both unrounded. Only short ü (München) arrives as 7. Visemes carry no text, so the server also returns Azure's word timings (`words: [{text, ms, endMs}]` in `/api/say`). In a word with ü or ö, the matching vowel viseme becomes F (ü) or E (ö).
- **Tuned by eye** (the user compared them side by side):
  - B is now a neutral, slightly open mouth. The old wide grin with teeth made talking look like grinning.
  - "i" (ID 6) stays on C. The narrow B looked worse.
  - Consonants keep their own shape. Taking over the rounding of a neighbouring vowel, both after and before it, made the mouth look worse and was removed.
  - `thinking` shows only once the wait passes 0.4 s, so short waits don't twitch.
- **Azure blend shapes** (`FacialExpression`, 55 values at 60 fps) work for German, but barely change over a sentence. They would not fix ü/ö.
- **Mood:** a hard call gave `concerned` and a thank-you gave `warm`. A plain question ("Was hilft gegen Grübeln nach der Schicht?") also gave `concerned`.
- **Verdict:**
  - Speed ✓.
  - Lip sync ✓ after tuning.
  - States ✓.
  - Mood ✓.
  - The user found it "looks good".
  - The contract is unchanged, apart from `words` in the server response.

## Comparison with open-source lip sync (2026-12-07)

The shape names follow the Hanna-Barbera / Rhubarb standard. The Azure-to-shape table and the drawings were our own. They were compared against [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) (`animationRules.cpp`, README), [TalkingHead](https://github.com/met4citizen/TalkingHead) (its Azure map and `lipsync-de.mjs`, which is AI-assisted and weak), and Azure's real IDs for German test words.

Deviations, tried as toggles under "Regeln" and compared by eye (2026-12-09):

- **Adopted, now the default: kurzes u rund.** Short u ("und", "Mutter") arrives as ID 4 like e. The word rule sets F, like ü.
- **Adopted, now the default: ei/au in zwei Teilen.** Azure sends one ID per diphthong. Rhubarb splits at 60 %: ai D → B, au D → E, oi E → B, with C first when short (ai under 200 ms, au under 300 ms).
- **Rejected: a smaller E.** Rhubarb's E is "slightly rounded" and no more open than C. Ours is 26 × 30, C is 19 tall. A 28 × 18 oval was not better.
- **Rejected: stretching short shapes to 70 ms** (Rhubarb's minimum, borrowing time from a longer neighbour) was not better. A plain 70 ms minimum was worse: it deleted short vowels ("zu", "heute").
- **Rejected again: i schmal.** Rhubarb and Preston Blair put i on B. The first test used the old grin B. With the redrawn B, C was still preferred. The toggle stays.

Not adopted: Rhubarb's context-dependent consonants (closest shape to the neighbours), because borrowing from neighbours looked worse here. Not yet tried: l as H only when long (in Rhubarb, an l under 200 ms follows its neighbours), and h taking the next vowel's shape.

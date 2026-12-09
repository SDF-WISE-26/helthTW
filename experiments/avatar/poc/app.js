import { VOICES } from "./src/tts.mjs";
import { pageState } from "./src/page-state.mjs";
import { SHAPES, applyWordRules, buildTimeline, weightsAt } from "./src/visemes.mjs";

const STATES = ["idle", "listening", "thinking", "speaking"];
const MOODS = ["neutral", "warm", "concerned"];
const NUMBERS = [...SHAPES.map((s) => `mouth${s}`), "voice"];
const SENTENCES = [
  "Schön, dass du da bist.",
  "Über München fliegen Möwen.",
  "Pfeif auf die Pflicht.",
  "Ich höre dir zu.",
  "Und auch meine Mutter ist heute zu Haus.",
];
const MUTE = new URLSearchParams(location.search).get("mute") === "1";

const $ = (id) => document.getElementById(id);
const el = {
  text: $("text"),
  send: $("send"),
  reply: $("reply"),
  error: $("error"),
  timings: $("timings"),
  voice: $("voice"),
  reset: $("reset"),
  strip: $("strip"),
  marker: $("marker"),
};

let vm = null;
let mode = "live";
let focused = false;
let waiting = false;
let thinking = false; // true once the wait has lasted THINK_DELAY_MS
let thinkTimer = 0;
const THINK_DELAY_MS = 400;
let playing = false;
let timeline = [];
let durationMs = 0;
let events = [];
let playback = null; // { source, startTime, analyser, buf }
let voiceLevel = 0;
let lastFrame = performance.now();
let ctx = null;

// ---- view model -------------------------------------------------------------

function setEnum(name, value) {
  if (vm) vm.enum(name).value = value;
}
function setNum(name, value) {
  if (vm) vm.number(name).value = value;
}
function applyState() {
  if (mode !== "live") return;
  setEnum(
    "state",
    pageState({ focused, hasText: el.text.value.trim() !== "", waiting, playing, thinking }),
  );
  refreshButtons();
}
function clearThinking() {
  clearTimeout(thinkTimer);
  thinkTimer = 0;
  thinking = false;
}
function rest() {
  for (const s of SHAPES) setNum(`mouth${s}`, s === "X" ? 100 : 0);
  setNum("voice", 0);
  voiceLevel = 0;
}

// ---- controls ---------------------------------------------------------------

const stateButtons = {};
const moodButtons = {};
const sliders = {};

function makeButtons(host, values, store, onPick) {
  for (const v of values) {
    const b = document.createElement("button");
    b.textContent = v;
    b.addEventListener("click", () => onPick(v));
    host.append(b);
    store[v] = b;
  }
}
makeButtons($("states"), STATES, stateButtons, (v) => mode === "manual" && setEnum("state", v));
makeButtons($("moods"), MOODS, moodButtons, (v) => mode === "manual" && setEnum("mood", v));

for (const name of NUMBERS) {
  const row = document.createElement("label");
  row.className = "slider";
  const input = document.createElement("input");
  input.type = "range";
  input.min = "0";
  input.max = "100";
  input.value = name === "mouthX" ? "100" : "0";
  const out = document.createElement("output");
  out.textContent = input.value;
  row.append(name, input, out);
  input.addEventListener("input", () => {
    out.textContent = input.value;
    if (mode === "manual") setNum(name, Number(input.value));
  });
  $("sliders").append(row);
  sliders[name] = { input, out };
}

for (const v of VOICES) {
  const o = document.createElement("option");
  o.value = v;
  o.textContent = v.replace(/^de-DE-/, "").replace(/Neural$/, "");
  el.voice.append(o);
}

function refreshButtons() {
  const manual = mode === "manual";
  $("mode-manual").setAttribute("aria-pressed", String(manual));
  $("mode-live").setAttribute("aria-pressed", String(!manual));
  $("mode-manual").disabled = $("mode-live").disabled = !vm;
  const busy = waiting || playing;
  el.send.disabled = manual || busy || el.text.value.trim() === "";
  for (const b of document.querySelectorAll("#tests button")) b.disabled = manual || busy;
  for (const b of [...Object.values(stateButtons), ...Object.values(moodButtons)])
    b.disabled = !manual;
  for (const { input } of Object.values(sliders)) input.disabled = !manual;
  el.voice.disabled = busy;
}

function mirror() {
  // Show what the view model holds right now; in Manuell the controls are the source instead.
  if (!vm) return;
  if (mode === "live") {
    for (const name of NUMBERS) {
      const v = Math.round(vm.number(name).value);
      sliders[name].input.value = String(v);
      sliders[name].out.textContent = String(v);
    }
  }
  const state = vm.enum("state").value;
  const mood = vm.enum("mood").value;
  for (const [k, b] of Object.entries(stateButtons))
    b.setAttribute("aria-pressed", String(k === state));
  for (const [k, b] of Object.entries(moodButtons))
    b.setAttribute("aria-pressed", String(k === mood));
}

function setMode(next) {
  if (!vm || next === mode) return;
  if (next === "manual") {
    stopPlayback();
    mode = "manual";
    // Controls take over the current values.
    for (const name of NUMBERS) {
      const v = Math.round(vm.number(name).value);
      sliders[name].input.value = String(v);
      sliders[name].out.textContent = String(v);
    }
  } else {
    mode = "live";
    rest();
    applyState();
  }
  refreshButtons();
}
$("mode-manual").addEventListener("click", () => setMode("manual"));
$("mode-live").addEventListener("click", () => setMode("live"));
$("dark").addEventListener("change", (e) =>
  document.body.classList.toggle("dark", e.target.checked),
);

// ---- chat -------------------------------------------------------------------

for (const sentence of SENTENCES) {
  const b = document.createElement("button");
  b.textContent = sentence;
  b.addEventListener("click", () => void say(sentence, true));
  $("tests").append(b);
}

el.text.addEventListener("focus", () => {
  focused = true;
  applyState();
  refreshButtons();
});
el.text.addEventListener("blur", () => {
  focused = false;
  applyState();
  refreshButtons();
});
el.text.addEventListener("input", () => {
  applyState();
  refreshButtons();
});
el.text.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !el.send.disabled) el.send.click();
});
el.send.addEventListener("click", () => {
  const text = el.text.value.trim();
  if (!text) return;
  el.text.value = "";
  void say(text, false);
});
el.reset.addEventListener("click", async () => {
  try {
    await fetch("/api/reset", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    el.error.textContent = "";
  } catch {
    el.error.textContent = "Verlauf löschen fehlgeschlagen";
  }
});

function showTimings(t, speakOnly) {
  if (!t) return;
  const parts = [];
  if (!speakOnly && t.llmMs) parts.push(`LLM ${t.llmMs} ms`);
  parts.push(`Azure ${t.ttsMs} ms`, `gesamt ${t.totalMs} ms`);
  el.timings.textContent = parts.join(" · ");
}

async function say(text, speakOnly) {
  if (mode !== "live" || waiting || playing) return;
  // Created inside the click handler so the browser allows audio.
  ctx ??= new AudioContext();
  const resumed = ctx.state === "suspended" ? ctx.resume().catch(() => {}) : Promise.resolve();

  waiting = true;
  clearThinking();
  thinkTimer = setTimeout(() => {
    thinkTimer = 0;
    if (!waiting) return;
    thinking = true;
    applyState();
  }, THINK_DELAY_MS);
  el.reply.textContent = "";
  el.error.textContent = "";
  el.timings.textContent = "";
  applyState();
  refreshButtons();
  try {
    let data;
    let failure = "";
    try {
      const res = await fetch("/api/say", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, voice: el.voice.value, speakOnly }),
      });
      data = await res.json();
      if (!res.ok) {
        failure = data.error === "tts" ? "Sprachausgabe fehlgeschlagen" : "Antwort fehlgeschlagen";
        if (data.error !== "tts") data = null;
      }
    } catch {
      failure = "Antwort fehlgeschlagen";
      data = null;
    }

    if (data?.reply !== undefined) {
      el.reply.textContent = data.reply;
      if (data.mood && mode === "live") setEnum("mood", data.mood);
      showTimings(data.timings, speakOnly);
    }
    el.error.textContent = failure;

    if (!failure && data && mode === "live") {
      try {
        await resumed;
        if (ctx.state !== "running") throw new Error("audio context not running");
        await play(data);
      } catch {
        el.error.textContent = "Wiedergabe fehlgeschlagen";
      }
    }
  } catch {
    el.error.textContent = "Antwort fehlgeschlagen";
  } finally {
    waiting = false;
    clearThinking();
    applyState();
    refreshButtons();
  }
}

async function play(data) {
  const bytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
  const buf = await ctx.decodeAudioData(bytes.buffer);
  // The user may have switched to Manuell while decoding.
  if (mode !== "live") return false;
  events = applyWordRules(data.visemes, data.words ?? [], {
    umlauts: $("rule-round").checked,
    u: $("rule-u").checked,
  });
  durationMs = data.durationMs;
  timeline = buildTimeline(events, durationMs, {
    iAsB: $("rule-i").checked,
    diphthongs: $("rule-diph").checked,
  });
  drawStrip();

  const source = ctx.createBufferSource();
  source.buffer = buf;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  const gain = ctx.createGain();
  gain.gain.value = MUTE ? 0 : 1;
  source.connect(analyser);
  analyser.connect(gain);
  gain.connect(ctx.destination);

  // Scheduled slightly ahead; the clock is the moment the sound is actually heard.
  const t0 = ctx.currentTime + 0.05;
  playback = {
    source,
    analyser,
    startTime: t0 + (ctx.outputLatency || 0),
    samples: new Float32Array(1024),
  };
  source.addEventListener("ended", () => {
    if (playback?.source === source) finishPlayback();
  });
  waiting = false;
  clearThinking();
  playing = true;
  applyState();
  refreshButtons();
  source.start(t0);
  return true;
}

function finishPlayback() {
  playback = null;
  playing = false;
  el.marker.style.display = "none";
  if (mode === "live") {
    rest();
    applyState();
  }
  refreshButtons();
}

function stopPlayback() {
  if (!playback) return;
  const { source } = playback;
  playback = null;
  try {
    source.stop();
  } catch {
    // already stopped
  }
  playing = false;
  waiting = false;
  clearThinking();
  el.marker.style.display = "none";
}

// ---- viseme strip -----------------------------------------------------------

function drawStrip() {
  el.strip.querySelectorAll(".seg").forEach((n) => n.remove());
  if (!durationMs) return;
  for (const seg of timeline) {
    // Azure ID of the event that opens this segment (or the closest one before it).
    const open =
      events.filter((e) => e.ms <= seg.start).at(-1) ?? events.find((e) => e.ms >= seg.start);
    const div = document.createElement("div");
    div.className = "seg" + (seg.shape === "X" ? " rest" : "");
    div.style.left = `${(seg.start / durationMs) * 100}%`;
    div.style.width = `${((seg.end - seg.start) / durationMs) * 100}%`;
    div.innerHTML = "";
    div.append(seg.shape, document.createElement("br"), String(open?.id ?? ""));
    div.title = `${seg.shape} · Azure ${open?.id ?? "?"} · ${Math.round(seg.start)}–${Math.round(seg.end)} ms`;
    el.strip.append(div);
  }
}

// ---- frame loop -------------------------------------------------------------

function frame(now) {
  const dt = now - lastFrame;
  lastFrame = now;
  if (vm && playback && mode === "live") {
    const t = Math.max(0, (ctx.currentTime - playback.startTime) * 1000);
    const w = weightsAt(timeline, t);
    for (const [k, v] of Object.entries(w)) setNum(k, v);

    playback.analyser.getFloatTimeDomainData(playback.samples);
    let sum = 0;
    for (const s of playback.samples) sum += s * s;
    const rms = Math.sqrt(sum / playback.samples.length);
    const target = Math.min(1, Math.max(0, (rms - 0.02) * 4.5)) * 100;
    const tau = target > voiceLevel ? 40 : 120;
    voiceLevel += (target - voiceLevel) * (1 - Math.exp(-dt / tau));
    setNum("voice", Math.round(voiceLevel));

    if (durationMs) {
      el.marker.style.display = "block";
      el.marker.style.left = `${Math.min(100, (t / durationMs) * 100)}%`;
    }
  }
  mirror();
  requestAnimationFrame(frame);
}

// ---- start ------------------------------------------------------------------

refreshButtons();
const r = new rive.Rive({
  src: "lantern.riv",
  artboard: "Lantern",
  stateMachines: "Lantern",
  autoBind: true,
  autoplay: true,
  canvas: $("lantern"),
  onLoad() {
    r.resizeDrawingSurfaceToCanvas();
    vm = r.viewModelInstance;
    refreshButtons();
    rest();
    applyState();
    document.body.dataset.ready = "1";
    requestAnimationFrame(frame);
  },
  onLoadError(e) {
    el.error.textContent = "Laterne konnte nicht geladen werden: " + e;
    document.body.dataset.ready = "error";
  },
});
window.addEventListener("resize", () => r.resizeDrawingSurfaceToCanvas());

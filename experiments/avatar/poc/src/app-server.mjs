// Local server for the avatar PoC: static files plus POST /api/say (LLM, then speech) and /api/reset.
// Nothing the user types is logged; the only log line per request is method, path, status and total time.
import { readFile } from "node:fs/promises";
import http from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { VOICES } from "./tts.mjs";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".riv": "application/octet-stream",
  ".wasm": "application/wasm",
};
const RIVE_DIR = fileURLToPath(
  new URL("../node_modules/@rive-app/canvas-single/", import.meta.url),
);
const VENDOR = { "/vendor/rive.js": "rive.js" };
const MAX_BODY = 10 * 1024;
const MAX_TEXT = 500;
const MAX_HISTORY = 6;

function withTimeout(fn, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([Promise.resolve().then(fn), timeout]).finally(() => clearTimeout(timer));
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size <= MAX_BODY) chunks.push(chunk);
    });
    req.on("end", () => {
      if (size > MAX_BODY) return reject(new Error("body"));
      try {
        const data = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        if (data === null || typeof data !== "object" || Array.isArray(data))
          throw new Error("body");
        resolveBody(data);
      } catch {
        reject(new Error("body"));
      }
    });
    req.on("error", () => reject(new Error("body")));
  });
}

export function createApp({ ask, speak, root, timeoutMs = 30000 }) {
  const history = [];
  const rootDir = resolve(root);

  function send(res, status, body, type = "application/json") {
    const payload = type === "application/json" && body !== undefined ? JSON.stringify(body) : body;
    res.writeHead(status, payload === undefined ? {} : { "content-type": type });
    res.end(payload);
  }

  async function say(req, res) {
    const started = performance.now();
    let data;
    try {
      data = await readBody(req);
    } catch {
      return send(res, 400, { error: "body" });
    }
    const text = typeof data.text === "string" ? data.text.trim() : "";
    if (!text || text.length > MAX_TEXT) return send(res, 400, { error: "text" });
    const voice = data.voice ?? VOICES[0];
    if (!VOICES.includes(voice)) return send(res, 400, { error: "voice" });

    let reply = text;
    let mood = "neutral";
    let llmMs = 0;
    if (data.speakOnly !== true) {
      const t0 = performance.now();
      try {
        ({ reply, mood } = await withTimeout(
          () => ask({ history: [...history], text }),
          timeoutMs,
        ));
      } catch {
        return send(res, 502, { error: "llm" });
      }
      llmMs = Math.round(performance.now() - t0);
      history.push({ role: "user", content: text }, { role: "assistant", content: reply });
      history.splice(0, Math.max(0, history.length - MAX_HISTORY));
    }

    const t1 = performance.now();
    let speech;
    let failed = false;
    try {
      speech = await withTimeout(() => speak({ text: reply, voice }), timeoutMs);
    } catch {
      failed = true;
    }
    const now = performance.now();
    const timings = { llmMs, ttsMs: Math.round(now - t1), totalMs: Math.round(now - started) };
    if (failed) return send(res, 502, { error: "tts", reply, mood, timings });
    return send(res, 200, {
      reply,
      mood,
      audio: Buffer.from(speech.audio).toString("base64"),
      visemes: speech.visemes,
      words: speech.words ?? [],
      durationMs: speech.durationMs,
      timings,
    });
  }

  async function serveFile(res, urlPath) {
    let file;
    try {
      const name = decodeURIComponent(urlPath);
      if (VENDOR[name]) file = join(RIVE_DIR, VENDOR[name]);
      else {
        const target = resolve(rootDir, "." + (name === "/" ? "/index.html" : name));
        if (!target.startsWith(rootDir + sep) || !TYPES[extname(target)]) throw new Error("path");
        file = target;
      }
      const data = await readFile(file);
      return send(res, 200, data, TYPES[extname(file)]);
    } catch {
      return send(res, 404, "Not found", "text/plain");
    }
  }

  const server = http.createServer(async (req, res) => {
    const started = performance.now();
    const path = (req.url ?? "/").split("?")[0];
    res.on("finish", () => {
      const ms = Math.round(performance.now() - started);
      console.log(`${req.method} ${path} ${res.statusCode} ${ms}ms`);
    });
    try {
      const port = server.address()?.port;
      if (req.headers.host !== `127.0.0.1:${port}` && req.headers.host !== `localhost:${port}`) {
        req.resume();
        return send(res, 403, { error: "host" });
      }
      const isPost = req.method === "POST" && (path === "/api/say" || path === "/api/reset");
      if (isPost && !/^application\/json\s*(;|$)/i.test(req.headers["content-type"] ?? "")) {
        req.resume();
        return send(res, 415, { error: "type" });
      }
      if (req.method === "POST" && path === "/api/say") return await say(req, res);
      if (req.method === "POST" && path === "/api/reset") {
        history.length = 0;
        req.resume();
        return send(res, 204);
      }
      if (req.method === "GET") return await serveFile(res, path);
      return send(res, 404, "Not found", "text/plain");
    } catch {
      if (!res.headersSent) send(res, 500, { error: "server" });
    }
  });
  return server;
}

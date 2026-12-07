import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { VOICES } from "./tts.mjs";
import { createApp } from "./app-server.mjs";

const AUDIO = Buffer.from([1, 2, 3, 4]);
const servers = [];
const parents = [];

function makeRoot() {
  const parent = mkdtempSync(join(tmpdir(), "avatar-test-"));
  parents.push(parent);
  const root = join(parent, "root");
  mkdirSync(root);
  writeFileSync(join(parent, "outside.js"), "outside");
  writeFileSync(join(parent, ".env"), "SECRET=1");
  writeFileSync(join(root, ".env"), "X=1");
  writeFileSync(join(root, "index.html"), "<h1>stub</h1>");
  writeFileSync(join(root, "a.riv"), "riv");
  writeFileSync(join(root, "a.wasm"), "wasm");
  writeFileSync(join(root, "secret.txt"), "nope");
  return root;
}

async function start(opts = {}) {
  const ask = opts.ask ?? vi.fn(async () => ({ reply: "Hi", mood: "happy" }));
  const speak =
    opts.speak ??
    vi.fn(async () => ({ audio: AUDIO, visemes: [{ id: 1, ms: 0 }], durationMs: 500 }));
  const app = createApp({ ask, speak, root: opts.root ?? makeRoot(), timeoutMs: opts.timeoutMs });
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  servers.push(app);
  return { ask, speak, base: `http://127.0.0.1:${app.address().port}`, port: app.address().port };
}

const post = (base, path, body) =>
  fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

function rawRequest(port, path, { method = "GET", headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("error", reject);
    req.end(method === "POST" ? '{"text":"x"}' : undefined);
  });
}
const rawGet = (port, path) => rawRequest(port, path);

afterEach(async () => {
  vi.restoreAllMocks();
  for (const dir of parents.splice(0)) rmSync(dir, { recursive: true, force: true });
  await Promise.all(
    servers.splice(0).map((s) => new Promise((r) => (s.closeAllConnections(), s.close(r)))),
  );
});

describe("POST /api/say", () => {
  it("returns reply, base64 audio and timings", async () => {
    const { ask, base } = await start();
    const res = await post(base, "/api/say", { text: " Hallo " });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.reply).toBe("Hi");
    expect(body.mood).toBe("happy");
    expect(body.audio).toBe(AUDIO.toString("base64"));
    expect(body.visemes).toEqual([{ id: 1, ms: 0 }]);
    expect(body.durationMs).toBe(500);
    expect(body.words).toEqual([]);
    expect(typeof body.timings.totalMs).toBe("number");
    expect(typeof body.timings.llmMs).toBe("number");
    expect(typeof body.timings.ttsMs).toBe("number");
    expect(ask.mock.calls[0][0].text).toBe("Hallo");
  });

  it("keeps the last 6 messages and reset clears them", async () => {
    const seen = [];
    const ask = vi.fn(async ({ history }) => {
      seen.push(history.length);
      return { reply: "r", mood: "neutral" };
    });
    const { base } = await start({ ask });
    for (let i = 0; i < 5; i++) await post(base, "/api/say", { text: `t${i}` });
    expect(seen).toEqual([0, 2, 4, 6, 6]);
    const reset = await post(base, "/api/reset", {});
    expect(reset.status).toBe(204);
    await post(base, "/api/say", { text: "x" });
    expect(seen.at(-1)).toBe(0);
  });

  it("skips the LLM with speakOnly", async () => {
    const { ask, speak, base } = await start();
    const res = await post(base, "/api/say", { text: "Sag das", speakOnly: true });
    const body = await res.json();
    expect(ask).not.toHaveBeenCalled();
    expect(body.reply).toBe("Sag das");
    expect(body.mood).toBe("neutral");
    expect(speak.mock.calls[0][0].text).toBe("Sag das");
  });

  it("validates text length", async () => {
    const { base } = await start();
    for (const text of ["   ", "a".repeat(501), 5, undefined]) {
      const res = await post(base, "/api/say", { text });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "text" });
    }
    expect((await post(base, "/api/say", { text: "a".repeat(500) })).status).toBe(200);
  });

  it("validates voice, defaulting to the first", async () => {
    const { speak, base } = await start();
    const bad = await post(base, "/api/say", { text: "x", voice: "nope" });
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: "voice" });
    await post(base, "/api/say", { text: "x" });
    expect(speak.mock.calls[0][0].voice).toBe(VOICES[0]);
    await post(base, "/api/say", { text: "x", voice: VOICES[1] });
    expect(speak.mock.calls[1][0].voice).toBe(VOICES[1]);
  });

  it("rejects invalid JSON and bodies over 10 kB", async () => {
    const { base } = await start();
    for (const body of ["{nope", JSON.stringify({ text: "a".repeat(11000) })]) {
      const res = await post(base, "/api/say", body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "body" });
    }
  });

  it("returns 502 llm when ask throws", async () => {
    const ask = vi.fn(async () => {
      throw new Error("llm 500");
    });
    const { speak, base } = await start({ ask });
    const res = await post(base, "/api/say", { text: "x" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "llm" });
    expect(speak).not.toHaveBeenCalled();
  });

  it("returns 502 tts with the reply when speak throws, and keeps history", async () => {
    const seen = [];
    const ask = vi.fn(async ({ history }) => {
      seen.push(history.length);
      return { reply: "Antwort", mood: "happy" };
    });
    const speak = vi.fn(async () => {
      throw new Error("tts boom");
    });
    const { base } = await start({ ask, speak });
    const res = await post(base, "/api/say", { text: "x" });
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error).toBe("tts");
    expect(body.reply).toBe("Antwort");
    expect(body.mood).toBe("happy");
    expect(typeof body.timings.totalMs).toBe("number");
    await post(base, "/api/say", { text: "y" });
    expect(seen).toEqual([0, 2]);
  });

  it("treats a hanging step as failed after timeoutMs", async () => {
    const never = () => new Promise(() => {});
    const a = await start({ ask: never, timeoutMs: 50 });
    const r1 = await post(a.base, "/api/say", { text: "x" });
    expect(r1.status).toBe(502);
    expect(await r1.json()).toEqual({ error: "llm" });
    const b = await start({ speak: never, timeoutMs: 50 });
    const r2 = await post(b.base, "/api/say", { text: "x" });
    expect(r2.status).toBe(502);
    expect((await r2.json()).error).toBe("tts");
  });

  it("logs no request or reply text", async () => {
    const spies = ["log", "error", "warn"].map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const ask = vi.fn(async () => ({ reply: "Antwort-Zebrafink-Laterne-4712", mood: "happy" }));
    const { base } = await start({ ask });
    await post(base, "/api/say", { text: "Zebrafink-Laterne-4711" });
    expect(spies[0]).toHaveBeenCalled();
    const logged = JSON.stringify(spies.map((s) => s.mock.calls));
    expect(logged).not.toContain("Zebrafink");
    expect(logged).not.toContain("Laterne");
  });
});

describe("request checks", () => {
  it("rejects a foreign Host header with 403", async () => {
    const { port } = await start();
    for (const [method, path] of [
      ["GET", "/"],
      ["POST", "/api/say"],
      ["POST", "/api/reset"],
    ]) {
      const headers = { host: "evil.example:" + port, "content-type": "application/json" };
      expect(await rawRequest(port, path, { method, headers }), path).toBe(403);
    }
    expect(await rawRequest(port, "/", { headers: { host: "127.0.0.1:1" } })).toBe(403);
    expect(await rawRequest(port, "/", { headers: { host: `localhost:${port}` } })).toBe(200);
  });

  it("reports the host error as JSON", async () => {
    const { port } = await start();
    const body = await new Promise((resolve) => {
      http.get({ host: "127.0.0.1", port, path: "/", headers: { host: "evil.example" } }, (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => resolve(data));
      });
    });
    expect(JSON.parse(body)).toEqual({ error: "host" });
  });

  it("requires a JSON content type on /api/say", async () => {
    const { ask, base, port } = await start();
    const res = await fetch(base + "/api/say", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: '{"text":"x"}',
    });
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({ error: "type" });
    expect(await rawRequest(port, "/api/say", { method: "POST" })).toBe(415);
    expect(ask).not.toHaveBeenCalled();
    const ok = await fetch(base + "/api/say", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: '{"text":"x"}',
    });
    expect(ok.status).toBe(200);
    expect((await post(base, "/api/reset", {})).status).toBe(204);
  });

  it("requires a JSON content type on /api/reset", async () => {
    const seen = [];
    const ask = vi.fn(async ({ history }) => {
      seen.push(history.length);
      return { reply: "r", mood: "neutral" };
    });
    const { base, port } = await start({ ask });
    await post(base, "/api/say", { text: "a" });
    const res = await fetch(base + "/api/reset", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "a=b",
    });
    expect(res.status).toBe(415);
    expect(await rawRequest(port, "/api/reset", { method: "POST" })).toBe(415);
    await post(base, "/api/say", { text: "b" });
    expect(seen).toEqual([0, 2]);
  });
});

describe("static files", () => {
  it("serves / and files with content types", async () => {
    const { base } = await start();
    const root = await fetch(base + "/");
    expect(root.status).toBe(200);
    expect(await root.text()).toContain("stub");
    expect((await fetch(base + "/index.html")).status).toBe(200);
    expect((await fetch(base + "/a.riv")).headers.get("content-type")).toBe(
      "application/octet-stream",
    );
    expect((await fetch(base + "/a.wasm")).headers.get("content-type")).toBe("application/wasm");
  });

  it("serves only allowed extensions and missing files as 404", async () => {
    const { base } = await start();
    expect((await fetch(base + "/secret.txt")).status).toBe(404);
    expect((await fetch(base + "/missing.js")).status).toBe(404);
  });

  it("rejects path traversal to allowed-extension files outside root", async () => {
    const { port } = await start();
    expect(await rawGet(port, "/outside.js")).toBe(404);
    for (const path of [
      "/../outside.js",
      "/%2e%2e/outside.js",
      "/..%2foutside.js",
      "/%2e%2e%2foutside.js",
      "/../.env",
      "/%2e%2e%2f.env",
      "/.env",
    ]) {
      expect(await rawGet(port, path), path).toBe(404);
    }
  });

  // CI does not npm-install the poc.
  const riveRuntime = fileURLToPath(
    new URL("../node_modules/@rive-app/canvas-single/rive.js", import.meta.url),
  );
  it.skipIf(!existsSync(riveRuntime))("serves the rive runtime", async () => {
    const { base } = await start();
    const res = await fetch(base + "/vendor/rive.js");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/javascript");
  });
});

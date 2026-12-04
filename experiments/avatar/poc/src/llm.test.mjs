import { describe, expect, it } from "vite-plus/test";
import { MOODS, SYSTEM_PROMPT, askLlm, parseReply } from "./llm.mjs";

const env = { LLM_BASE_URL: "http://llm.test/v1", LLM_API_KEY: "key", LLM_MODEL: "m" };

function okResponse(content) {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
}

describe("parseReply", () => {
  it("parses plain JSON", () => {
    expect(parseReply('{"reply":"Hallo.","mood":"warm"}')).toEqual({
      reply: "Hallo.",
      mood: "warm",
    });
  });

  it("strips code fences", () => {
    expect(parseReply('```json\n{"reply":"Hallo.","mood":"warm"}\n```')).toEqual({
      reply: "Hallo.",
      mood: "warm",
    });
  });

  it("falls back to neutral for unknown or missing mood", () => {
    expect(parseReply('Klar: {"reply":"Ok.","mood":"sad"}')).toEqual({
      reply: "Ok.",
      mood: "neutral",
    });
    expect(parseReply('{"reply":"Ok."}').mood).toBe("neutral");
  });

  it("uses plain text when there is no JSON", () => {
    expect(parseReply("  Einfach Text. ")).toEqual({ reply: "Einfach Text.", mood: "neutral" });
  });

  it("throws on an empty reply", () => {
    expect(() => parseReply('{"reply":"","mood":"warm"}')).toThrow("empty reply");
    expect(() => parseReply("   ")).toThrow("empty reply");
  });
});

describe("askLlm", () => {
  it("posts system prompt, history and user text", async () => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push({ url, init });
      return okResponse('{"reply":"Hallo.","mood":"concerned"}');
    };
    const history = [
      { role: "user", content: "a" },
      { role: "assistant", content: "b" },
    ];
    const result = await askLlm({ history, text: "neu", env, fetchImpl });

    expect(result).toEqual({ reply: "Hallo.", mood: "concerned" });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("http://llm.test/v1/chat/completions");
    expect(calls[0].init.headers.Authorization).toBe("Bearer key");
    const body = JSON.parse(calls[0].init.body);
    expect(body.model).toBe("m");
    expect(body.temperature).toBe(0.4);
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages).toEqual([
      { role: "system", content: SYSTEM_PROMPT },
      ...history,
      { role: "user", content: "neu" },
    ]);
  });

  it("retries once without response_format on 400", async () => {
    const bodies = [];
    const fetchImpl = async (_url, init) => {
      bodies.push(JSON.parse(init.body));
      return bodies.length === 1
        ? new Response("bad", { status: 400 })
        : okResponse('{"reply":"Ok.","mood":"neutral"}');
    };
    const result = await askLlm({ history: [], text: "x", env, fetchImpl });
    expect(result).toEqual({ reply: "Ok.", mood: "neutral" });
    expect(bodies).toHaveLength(2);
    expect(bodies[0].response_format).toBeDefined();
    expect(bodies[1].response_format).toBeUndefined();
  });

  it("rejects with the status only", async () => {
    const fetchImpl = async () => new Response("secret stuff", { status: 500 });
    const error = await askLlm({ history: [], text: "geheim", env, fetchImpl }).catch((e) => e);
    expect(error.message).toBe("llm 500");
    expect(error.message).not.toContain("secret");
  });

  it("does not leak a non-JSON 200 body", async () => {
    const fetchImpl = async () => new Response("secret stuff", { status: 200 });
    const error = await askLlm({ history: [], text: "x", env, fetchImpl }).catch((e) => e);
    expect(error.message).toBe("llm bad body");
    expect(error.message).not.toContain("secret");
  });

  it("hides network error details", async () => {
    const fetchImpl = async () => {
      throw new Error("connect failed http://llm.test/v1 key");
    };
    const error = await askLlm({ history: [], text: "x", env, fetchImpl }).catch((e) => e);
    expect(error.message).toBe("llm network");
  });
});

describe("SYSTEM_PROMPT", () => {
  it("has the rules and the mood format", () => {
    expect(SYSTEM_PROMPT).toContain("Keine Diagnosen");
    expect(SYSTEM_PROMPT).toContain("nicht deine Schuld");
    expect(SYSTEM_PROMPT).toContain("mood");
    expect(SYSTEM_PROMPT).not.toContain("show_material");
  });

  it("does not point to material sections", () => {
    expect(SYSTEM_PROMPT).not.toContain("Abschnitt 7");
    expect(SYSTEM_PROMPT).not.toMatch(/Kontakt|Item/);
  });

  it("lists the moods", () => {
    expect(MOODS).toEqual(["neutral", "warm", "concerned"]);
  });
});

import { describe, expect, it, vi } from "vite-plus/test";
import { VOICES, buildSsml, synthesize } from "./tts.mjs";

function fakeSdk({ result, visemes = [], throwOnSpeak = false }) {
  const close = vi.fn();
  class SpeechSynthesizer {
    constructor(config, audioConfig) {
      this.config = config;
      this.audioConfig = audioConfig;
      fakeSdk.last = this;
    }
    speakSsmlAsync(_ssml, ok, err) {
      if (throwOnSpeak === "sync")
        throw new Error(throwOnSpeak === "sync" ? "tts secret Geheimtext" : "x");
      if (throwOnSpeak) return err("boom");
      for (const e of visemes) this.visemeReceived?.(this, e);
      ok(result);
    }
    close() {
      close();
    }
  }
  const config = {};
  const sdk = {
    SpeechConfig: { fromSubscription: vi.fn(() => config) },
    SpeechSynthesisOutputFormat: { Audio24Khz48KBitRateMonoMp3: 3 },
    ResultReason: { SynthesizingAudioCompleted: 8, Canceled: 1 },
    SpeechSynthesizer,
  };
  return { sdk, close, config };
}

describe("buildSsml", () => {
  it("escapes XML special characters", () => {
    const ssml = buildSsml('Tom & Jerry <3 "hi"', VOICES[0]);
    expect(ssml).toContain("Tom &amp; Jerry &lt;3 &quot;hi&quot;");
    expect(ssml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
    expect(ssml).toContain(`<voice name="${VOICES[0]}">`);
    expect(ssml).toContain('<prosody rate="-8%">');
    expect(ssml).toContain('xml:lang="de-DE"');
  });

  it("throws for an unknown voice", () => {
    expect(() => buildSsml("x", "en-US-Foo")).toThrow();
  });
});

describe("synthesize", () => {
  const events = [
    { visemeId: 21, audioOffset: 0 },
    { visemeId: 2, audioOffset: 1_000_000 },
  ];

  it("returns audio, visemes in ms and duration", async () => {
    const { sdk, close, config } = fakeSdk({
      result: { reason: 8, audioData: new ArrayBuffer(4), audioDuration: 5_000_000 },
      visemes: events,
    });
    const out = await synthesize({ text: "Hallo", voice: VOICES[0], key: "k", region: "r", sdk });
    expect(out.visemes).toEqual([
      { id: 21, ms: 0 },
      { id: 2, ms: 100 },
    ]);
    expect(out.durationMs).toBe(500);
    expect(out.audio.length).toBe(4);
    expect(Buffer.isBuffer(out.audio)).toBe(true);
    expect(sdk.SpeechConfig.fromSubscription).toHaveBeenCalledWith("k", "r");
    expect(config.speechSynthesisOutputFormat).toBe(3);
    expect(fakeSdk.last.audioConfig).toBeNull();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("rejects without the text when canceled", async () => {
    const { sdk, close } = fakeSdk({ result: { reason: 1, errorDetails: "secret Geheimtext" } });
    const error = await synthesize({
      text: "Geheimtext",
      voice: VOICES[0],
      key: "k",
      region: "r",
      sdk,
    }).catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message.startsWith("tts")).toBe(true);
    expect(error.message).not.toContain("Geheimtext");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("rejects without details when the SDK errors", async () => {
    const { sdk, close } = fakeSdk({ throwOnSpeak: true });
    const error = await synthesize({
      text: "Geheimtext",
      voice: VOICES[0],
      key: "k",
      region: "r",
      sdk,
    }).catch((e) => e);
    expect(error.message.startsWith("tts")).toBe(true);
    expect(error.message).not.toContain("Geheimtext");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("rejects with a tts message when speakSsmlAsync throws synchronously", async () => {
    const { sdk, close } = fakeSdk({ throwOnSpeak: "sync" });
    const error = await synthesize({
      text: "Geheimtext",
      voice: VOICES[0],
      key: "k",
      region: "r",
      sdk,
    }).catch((e) => e);
    expect(error.message).toBe("tts failed");
    expect(error.message).not.toContain("Geheimtext");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("rejects instead of throwing for an unknown voice", async () => {
    const { sdk } = fakeSdk({ result: {} });
    await expect(
      synthesize({ text: "x", voice: "en-US-Foo", key: "k", region: "r", sdk }),
    ).rejects.toThrow();
  });
});

// Azure speech synthesis with viseme timing. The SDK is injected so tests can fake it.
// Never puts the text or SSML into an error or log.

export const VOICES = Object.freeze([
  "de-DE-SeraphinaMultilingualNeural",
  "de-DE-KatjaNeural",
  "de-DE-ConradNeural",
]);

const XML_ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (c) => XML_ESCAPES[c]);
}

export function buildSsml(text, voice) {
  if (!VOICES.includes(voice)) throw new Error("unknown voice");
  return (
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" ` +
    `xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="de-DE">` +
    `<voice name="${voice}"><prosody rate="-8%">${escapeXml(text)}</prosody></voice></speak>`
  );
}

// Azure reports offsets and durations in 100-ns ticks.
const TICKS_PER_MS = 10000;

const FAILED = "tts failed";

// Only errors of this class pass through; every other exception could carry SDK text.
class TtsError extends Error {}

export async function synthesize({ text, voice, key, region, sdk }) {
  const ssml = buildSsml(text, voice);
  let synthesizer;
  try {
    const config = sdk.SpeechConfig.fromSubscription(key, region);
    config.speechSynthesisOutputFormat =
      sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3;
    synthesizer = new sdk.SpeechSynthesizer(config, null);

    const visemes = [];
    synthesizer.visemeReceived = (_sender, e) => {
      visemes.push({ id: e.visemeId, ms: Math.round(e.audioOffset / TICKS_PER_MS) });
    };

    const words = [];
    synthesizer.wordBoundary = (_sender, e) => {
      if (e.boundaryType !== sdk.SpeechSynthesisBoundaryType.Word) return;
      const ms = Math.round(e.audioOffset / TICKS_PER_MS);
      words.push({ text: e.text, ms, endMs: ms + Math.round(e.duration / TICKS_PER_MS) });
    };

    const result = await new Promise((resolve, reject) => {
      synthesizer.speakSsmlAsync(ssml, resolve, () => reject(new TtsError(FAILED)));
    });
    if (result.reason !== sdk.ResultReason.SynthesizingAudioCompleted) {
      throw new TtsError(`tts ${sdk.ResultReason[result.reason] ?? result.reason}`);
    }
    return {
      audio: Buffer.from(result.audioData),
      visemes,
      words,
      durationMs: Math.round(result.audioDuration / TICKS_PER_MS),
    };
  } catch (error) {
    throw error instanceof TtsError ? error : new Error(FAILED);
  } finally {
    try {
      synthesizer?.close();
    } catch {
      // closing is best effort; the promise has already settled
    }
  }
}

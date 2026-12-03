import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject, SyntheticEvent } from "react";
import { REST_VISEMES, type AvatarVisemeWeights } from "./avatar-contract";
import { extractFormantVisemes, sampleCadenceVisemes } from "./avatar-visemes";

export type SpeechSource = "idle" | "sample" | "tts" | "cadence";

export type UseAvatarAudioOptions = {
  /** Called when the user pauses after speaking into the live mic — triggers a validating nod! */
  onMicPauseNod?: () => void;
};

/**
 * Unified real-time audio & lip-sync driver for Lio:
 * 1) Plays the bundled CC0 German Piper voice sample with multi-band Web Audio FFT formant visemes
 * 2) Speaks arbitrary German phrases via Web Speech API (de-DE) with syllable-synced visemes (or silent cadence fallback)
 * 3) Captures optional live microphone audio for attentive listening + automatic pause-triggered nods
 */
export function useAvatarAudio(
  meterElement: RefObject<HTMLElement | null>,
  options: UseAvatarAudioOptions = {},
) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const visemes = useRef<AvatarVisemeWeights>({ ...REST_VISEMES });
  const micLevel = useRef(0);

  const onMicPauseNodRef = useRef(options.onMicPauseNod);
  useEffect(() => {
    onMicPauseNodRef.current = options.onMicPauseNod;
  }, [options.onMicPauseNod]);

  const sampleGraph = useRef<{
    context: AudioContext;
    analyser: AnalyserNode;
    bins: Uint8Array<ArrayBuffer>;
  } | null>(null);

  const micGraph = useRef<{
    context: AudioContext;
    analyser: AnalyserNode;
    stream: MediaStream;
    waveform: Float32Array<ArrayBuffer>;
  } | null>(null);

  const [speechSource, setSpeechSource] = useState<SpeechSource>("idle");
  const [caption, setCaption] = useState<string | null>(null);
  const [micActive, setMicActive] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const cadenceTextRef = useRef("");
  const cadenceTimerRef = useRef<number | null>(null);

  const meterElementRef = useRef(meterElement);
  useEffect(() => {
    meterElementRef.current = meterElement;
  }, [meterElement]);

  const setMeterLevel = useCallback((level: string) => {
    const el = meterElementRef.current.current;
    if (el) el.style.setProperty("--lio-level", level);
  }, []);

  const resetVisemes = useCallback(() => {
    visemes.current = { ...REST_VISEMES };
    setMeterLevel("0");
  }, [setMeterLevel]);

  const stopCadenceTimer = useCallback(() => {
    if (cadenceTimerRef.current !== null) {
      window.clearTimeout(cadenceTimerRef.current);
      cadenceTimerRef.current = null;
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    stopCadenceTimer();
    const element = audioRef.current;
    if (element && !element.paused) {
      element.pause();
      element.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    cadenceTextRef.current = "";
    setSpeechSource("idle");
    setCaption(null);
    resetVisemes();
  }, [resetVisemes, stopCadenceTimer]);

  const stopMic = useCallback(() => {
    if (micGraph.current) {
      for (const track of micGraph.current.stream.getTracks()) {
        track.stop();
      }
      void micGraph.current.context.close();
      micGraph.current = null;
    }
    micLevel.current = 0;
    setMicActive(false);
    setMeterLevel("0");
  }, [setMeterLevel]);

  // Clean up on unmount
  useEffect(() => {
    const element = audioRef.current;
    return () => {
      stopCadenceTimer();
      element?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (sampleGraph.current) {
        void sampleGraph.current.context.close();
        sampleGraph.current = null;
      }
      if (micGraph.current) {
        for (const track of micGraph.current.stream.getTracks()) track.stop();
        void micGraph.current.context.close();
        micGraph.current = null;
      }
    };
  }, [stopCadenceTimer]);

  // 60fps loop for sample FFT formant extraction OR TTS/cadence viseme synthesis
  useEffect(() => {
    if (speechSource === "idle") {
      resetVisemes();
      return;
    }

    let frame = 0;
    const tick = (now: number) => {
      if (speechSource === "sample" && sampleGraph.current) {
        const { analyser, bins, context } = sampleGraph.current;
        analyser.getByteFrequencyData(bins);
        visemes.current = extractFormantVisemes(
          bins,
          context.sampleRate,
          analyser.fftSize,
          visemes.current,
        );
      } else if (speechSource === "tts" || speechSource === "cadence") {
        visemes.current = sampleCadenceVisemes(cadenceTextRef.current, now, visemes.current);
      }

      meterElement.current?.style.setProperty("--lio-level", visemes.current.energy.toFixed(3));
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [meterElement, resetVisemes, speechSource]);

  // 60fps loop for live microphone listening + automatic Meta-Muse pause-nod detection
  useEffect(() => {
    if (!micActive || !micGraph.current) return;

    const { analyser, waveform } = micGraph.current;
    let frame = 0;
    let smoothed = 0;
    let wasSpeakingSince = 0;
    let silenceStart = 0;
    let lastNodAt = 0;

    const tick = (now: number) => {
      analyser.getFloatTimeDomainData(waveform);
      let squares = 0;
      for (const sample of waveform) squares += sample * sample;
      const rms = Math.min(1, Math.sqrt(squares / waveform.length) * 6.5);
      smoothed += (rms - smoothed) * (rms > smoothed ? 0.5 : 0.2);
      micLevel.current = smoothed;
      meterElement.current?.style.setProperty("--lio-level", smoothed.toFixed(3));

      // Detect natural end-of-phrase pause (~600ms of speech followed by ~420ms silence) -> soft nod!
      if (smoothed > 0.14) {
        if (wasSpeakingSince === 0) wasSpeakingSince = now;
        silenceStart = 0;
      } else if (wasSpeakingSince > 0) {
        if (silenceStart === 0) silenceStart = now;
        const spokeLongEnough = now - wasSpeakingSince > 650;
        const pausedLongEnough = now - silenceStart > 420;
        if (spokeLongEnough && pausedLongEnough && now - lastNodAt > 2600) {
          lastNodAt = now;
          wasSpeakingSince = 0;
          silenceStart = 0;
          onMicPauseNodRef.current?.();
        }
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      micLevel.current = 0;
    };
  }, [meterElement, micActive]);

  const playSample = useCallback(
    async (sampleCaption: string) => {
      const element = audioRef.current;
      if (!element) return;
      stopSpeaking();
      stopMic();
      setAudioError(null);

      try {
        if (!sampleGraph.current) {
          const context = new AudioContext();
          const analyser = context.createAnalyser();
          analyser.fftSize = 1024;
          analyser.smoothingTimeConstant = 0.45;
          context.createMediaElementSource(element).connect(analyser).connect(context.destination);
          sampleGraph.current = {
            context,
            analyser,
            bins: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
          };
        }

        element.currentTime = 0;
        await Promise.all([sampleGraph.current.context.resume(), element.play()]);
        setCaption(sampleCaption);
        setSpeechSource("sample");
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        stopSpeaking();
        setAudioError("Die Hörprobe konnte gerade nicht gestartet werden.");
      }
    },
    [stopMic, stopSpeaking],
  );

  /**
   * Speaks a German phrase using browser TTS if available (with syllable-synced visemes),
   * or falls back smoothly to timed silent cadence so lip-sync always works reliably.
   */
  const speakPhrase = useCallback(
    (text: string, { audible = true }: { audible?: boolean } = {}) => {
      stopSpeaking();
      stopMic();
      setAudioError(null);
      cadenceTextRef.current = text;
      setCaption(text);

      const estimatedDurationMs = Math.max(2200, Math.min(9500, text.length * 64));

      if (audible && typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = "de-DE";
          utterance.rate = 0.94;
          utterance.pitch = 0.98;
          const voices = window.speechSynthesis.getVoices();
          const germanVoice =
            voices.find((v) => v.lang.toLowerCase().startsWith("de") && v.localService) ??
            voices.find((v) => v.lang.toLowerCase().startsWith("de"));
          if (germanVoice) utterance.voice = germanVoice;

          let finished = false;
          const finish = () => {
            if (finished) return;
            finished = true;
            stopCadenceTimer();
            setSpeechSource("idle");
            resetVisemes();
          };

          utterance.onend = finish;
          utterance.onerror = () => {
            // Gracefully stay in visual cadence if TTS engine refuses in headless/restricted browsers
            if (finished) return;
            setSpeechSource("cadence");
            cadenceTimerRef.current = window.setTimeout(finish, estimatedDurationMs);
          };

          setSpeechSource("tts");
          window.speechSynthesis.speak(utterance);
          // Safety timer in case onend never fires on some mobile browsers
          cadenceTimerRef.current = window.setTimeout(finish, estimatedDurationMs + 2500);
          return;
        } catch {
          // Fall through to cadence mode
        }
      }

      setSpeechSource("cadence");
      cadenceTimerRef.current = window.setTimeout(() => {
        setSpeechSource("idle");
        resetVisemes();
      }, estimatedDurationMs);
    },
    [resetVisemes, stopCadenceTimer, stopMic, stopSpeaking],
  );

  /**
   * Drives silent visual lip-sync cadence during real streaming chat responses.
   */
  const driveStreamingText = useCallback(
    (text: string, active: boolean) => {
      if (!active) {
        if (speechSource === "cadence" && cadenceTimerRef.current === null) {
          setSpeechSource("idle");
          resetVisemes();
        }
        return;
      }
      if (speechSource === "sample" || speechSource === "tts") return;
      cadenceTextRef.current = text;
      if (speechSource !== "cadence") {
        setSpeechSource("cadence");
      }
    },
    [resetVisemes, speechSource],
  );

  const toggleMic = useCallback(async () => {
    if (micActive) {
      stopMic();
      return;
    }

    stopSpeaking();
    setAudioError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setAudioError("Mikrofon-Zugriff wird in diesem Browser nicht unterstützt.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      await context.resume();

      micGraph.current = {
        context,
        analyser,
        stream,
        waveform: new Float32Array(new ArrayBuffer(analyser.fftSize * 4)),
      };
      setMicActive(true);
    } catch {
      stopMic();
      setAudioError("Kein Mikrofon-Zugriff. Du kannst den Chat auch jederzeit per Text nutzen.");
    }
  }, [micActive, stopMic, stopSpeaking]);

  const syncSamplePlayback = useCallback(({ currentTarget }: SyntheticEvent<HTMLAudioElement>) => {
    if (currentTarget.paused || currentTarget.ended) {
      setSpeechSource((prev) => (prev === "sample" ? "idle" : prev));
    }
  }, []);

  return {
    audioRef,
    visemes,
    micLevel,
    speaking: speechSource !== "idle",
    speechSource,
    caption,
    micActive,
    audioError,
    playSample,
    speakPhrase,
    driveStreamingText,
    stopSpeaking,
    toggleMic,
    stopMic,
    syncSamplePlayback,
  };
}

import { useEffect, useRef, useState } from "react";
import type { RefObject, SyntheticEvent } from "react";

export function useAvatarSample(stage: RefObject<HTMLDivElement | null>) {
  const audio = useRef<HTMLAudioElement>(null);
  const voiceLevel = useRef(0);
  const graph = useRef<{ context: AudioContext; analyser: AnalyserNode } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const element = audio.current;
    return () => {
      element?.pause();
      if (graph.current) void graph.current.context.close();
      graph.current = null;
    };
  }, []);

  useEffect(() => {
    const analyser = graph.current?.analyser;
    const surface = stage.current;
    if (!playing || !analyser || !surface) return;

    const waveform = new Float32Array(analyser.fftSize);
    let frame = 0;
    let level = 0;

    const update = () => {
      analyser.getFloatTimeDomainData(waveform);
      let squares = 0;
      for (const sample of waveform) squares += sample * sample;
      const target = Math.min(1, Math.sqrt(squares / waveform.length) * 5);
      level += (target - level) * (target > level ? 0.55 : 0.25);
      voiceLevel.current = level;
      surface.style.setProperty("--voice", level.toFixed(3));
      frame = requestAnimationFrame(update);
    };

    frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      voiceLevel.current = 0;
      surface.style.removeProperty("--voice");
    };
  }, [playing, stage]);

  function stop() {
    const element = audio.current;
    if (element) {
      element.pause();
      element.currentTime = 0;
    }
    setPlaying(false);
  }

  async function play() {
    const element = audio.current;
    if (!element) return;
    setError(false);

    try {
      if (!graph.current) {
        const context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaElementSource(element).connect(analyser).connect(context.destination);
        graph.current = { context, analyser };
      }

      await Promise.all([graph.current.context.resume(), element.play()]);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      stop();
      setError(true);
    }
  }

  function syncPlayback({ currentTarget }: SyntheticEvent<HTMLAudioElement>) {
    setPlaying(!currentTarget.paused && !currentTarget.ended);
  }

  return { audio, playing, error, play, stop, syncPlayback, voiceLevel };
}

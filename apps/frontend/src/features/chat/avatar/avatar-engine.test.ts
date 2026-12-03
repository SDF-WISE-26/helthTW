import { describe, expect, it } from "vite-plus/test";
import type { ChatUIMessage } from "../chat-thread";
import { REST_VISEMES } from "./avatar-contract";
import { createSpring, sampleCoBreathing, stepSpring } from "./avatar-physics";
import { extractFormantVisemes, visemeForGermanChar } from "./avatar-visemes";
import { inferChatAvatarState } from "./infer-chat-avatar";
import { createLioRigEngine, stepLioRig } from "./lio-rig-solver";

describe("avatar-physics", () => {
  it("converges a 2nd-order spring smoothly toward its target", () => {
    const spring = createSpring(0);
    for (let i = 0; i < 120; i++) {
      stepSpring(spring, 10, 60, 14, 1 / 60);
    }
    expect(spring.value).toBeCloseTo(10, 1);
    expect(Math.abs(spring.velocity)).toBeLessThan(0.2);
  });

  it("cycles co-breathing through 4s inhale, 4s hold, and 6s exhale", () => {
    const inhaleStart = sampleCoBreathing(500);
    const inhaleEnd = sampleCoBreathing(3900);
    const holdMid = sampleCoBreathing(6000);
    const exhaleMid = sampleCoBreathing(11000);

    expect(inhaleStart.phase).toBe("inhale");
    expect(inhaleEnd.expansion).toBeGreaterThan(inhaleStart.expansion);
    expect(holdMid.phase).toBe("hold");
    expect(holdMid.expansion).toBeGreaterThan(0.95);
    expect(exhaleMid.phase).toBe("exhale");
    expect(exhaleMid.expansion).toBeLessThan(0.6);
  });
});

describe("avatar-visemes", () => {
  it("gates silence smoothly to zero", () => {
    const silent = new Uint8Array(512);
    const out = extractFormantVisemes(silent, 44100, 1024, REST_VISEMES);
    expect(out.energy).toBe(0);
    expect(out.open).toBe(0);
  });

  it("distinguishes low F1 open vowels from high F2 spread vowels", () => {
    const sampleRate = 44100;
    const fftSize = 1024;
    const binHz = sampleRate / fftSize;

    // Simulate strong F1 (~500 Hz, 'a'/'o')
    const lowBins = new Uint8Array(512);
    for (let hz = 300; hz <= 750; hz += 20) {
      lowBins[Math.floor(hz / binHz)] = 210;
    }
    const lowOut = extractFormantVisemes(lowBins, sampleRate, fftSize, REST_VISEMES);

    // Simulate strong F2 (~2000 Hz, 'e'/'i')
    const midBins = new Uint8Array(512);
    for (let hz = 1400; hz <= 2500; hz += 20) {
      midBins[Math.floor(hz / binHz)] = 210;
    }
    const midOut = extractFormantVisemes(midBins, sampleRate, fftSize, REST_VISEMES);

    expect(lowOut.open).toBeGreaterThan(midOut.open);
    expect(lowOut.round).toBeGreaterThan(midOut.round);
    expect(midOut.wide).toBeGreaterThan(lowOut.wide);
  });

  it("maps distinct German vowels and consonants to distinct shapes", () => {
    const a = visemeForGermanChar("a");
    const i = visemeForGermanChar("i");
    const u = visemeForGermanChar("u");
    const s = visemeForGermanChar("s");
    const m = visemeForGermanChar("m");

    expect(a.open).toBeGreaterThan(0.8);
    expect(i.wide).toBeGreaterThan(0.8);
    expect(u.round).toBeGreaterThan(0.8);
    expect(s.narrow).toBeGreaterThan(0.7);
    expect(m.open).toBeLessThan(0.1);
  });
});

describe("inferChatAvatarState", () => {
  it("welcomes warmly on empty chat and listens when user types", () => {
    const empty = inferChatAvatarState({
      messages: [],
      status: "ready",
      userTyping: false,
      audioSpeaking: false,
      breathingActive: false,
    });
    expect(empty.mood).toBe("warm");
    expect(empty.gestureKind).toBe("wave");

    const typing = inferChatAvatarState({
      messages: [],
      status: "ready",
      userTyping: true,
      audioSpeaking: false,
      breathingActive: false,
    });
    expect(typing.mood).toBe("listening");
    expect(typing.activity).toBe("listening");
  });

  it("switches to empathetic mood on supportive German replies and respects crisis stillness", () => {
    const empatheticMsg: ChatUIMessage = {
      id: "m1",
      role: "assistant",
      parts: [
        { type: "text", text: "Das klingt, als würde dich der Einsatz noch stark belasten." },
      ],
    };
    const empathetic = inferChatAvatarState({
      messages: [empatheticMsg],
      status: "streaming",
      userTyping: false,
      audioSpeaking: false,
      breathingActive: false,
    });
    expect(empathetic.mood).toBe("empathetic");
    expect(empathetic.activity).toBe("speaking");
    expect(empathetic.isCrisis).toBe(false);

    const crisisMsg: ChatUIMessage = {
      id: "m2",
      role: "assistant",
      parts: [
        {
          type: "tool-show_crisis",
          toolCallId: "tc1",
          state: "output-available",
          input: { category: "suicidal_tendency" },
          output: { crisis: true },
        },
      ],
    };
    const crisis = inferChatAvatarState({
      messages: [crisisMsg],
      status: "ready",
      userTyping: false,
      audioSpeaking: false,
      breathingActive: false,
    });
    expect(crisis.isCrisis).toBe(true);
    expect(crisis.activity).toBe("crisis_still");
  });
});

describe("lio-rig-solver", () => {
  it("moves arms smoothly toward grounding open pose during co-breathing", () => {
    const engine = createLioRigEngine(0);
    let pose = stepLioRig(engine, {
      now: 16,
      mood: "calm",
      activity: "idle",
      gesture: null,
      visemes: REST_VISEMES,
      gaze: { x: 0, y: 0 },
      micLevel: 0,
      breathingStartedAt: null,
      reducedMotion: false,
    });
    const restingRightWristX = pose.rightArm.wristX;

    for (let t = 32; t <= 2000; t += 16) {
      pose = stepLioRig(engine, {
        now: t,
        mood: "grounding",
        activity: "breathing",
        gesture: null,
        visemes: REST_VISEMES,
        gaze: { x: 0, y: 0 },
        micLevel: 0,
        breathingStartedAt: 32,
        reducedMotion: false,
      });
    }

    expect(pose.sereneArcOpacity).toBeGreaterThan(0.8);
    expect(pose.rightArm.wristX).toBeGreaterThan(restingRightWristX + 40);
    expect(pose.breathing?.phase).toBe("inhale");
  });
});

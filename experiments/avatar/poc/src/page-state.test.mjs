import { describe, expect, it } from "vite-plus/test";
import { pageState } from "./page-state.mjs";

describe("pageState", () => {
  for (let bits = 0; bits < 32; bits++) {
    const input = {
      focused: !!(bits & 1),
      hasText: !!(bits & 2),
      waiting: !!(bits & 4),
      playing: !!(bits & 8),
      thinking: !!(bits & 16),
    };
    let expected = "idle";
    if (input.playing) expected = "speaking";
    else if (input.waiting && input.thinking) expected = "thinking";
    else if (input.focused || input.hasText) expected = "listening";
    it(`${JSON.stringify(input)} -> ${expected}`, () => {
      expect(pageState(input)).toBe(expected);
    });
  }
});

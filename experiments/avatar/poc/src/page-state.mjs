// Which lantern state the page asks for. Priority: playing, thinking, typing, rest.
// `thinking` is set by the page once the wait has lasted a moment, so short waits do not twitch.
export function pageState({ focused, hasText, waiting, playing, thinking }) {
  if (playing) return "speaking";
  if (waiting && thinking) return "thinking";
  if (focused || hasText) return "listening";
  return "idle";
}

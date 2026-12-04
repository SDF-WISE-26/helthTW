// Which lantern state the page asks for. Priority: playing, waiting, typing, rest.
export function pageState({ focused, hasText, waiting, playing }) {
  if (playing) return "speaking";
  if (waiting) return "thinking";
  if (focused || hasText) return "listening";
  return "idle";
}

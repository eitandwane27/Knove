import { cubicBezier, spring } from "motion";
import { ease, spring as springs } from "@animate-ui/react/utils/motion";

// Preview timestamps are in ms. Play the opening at half speed.
const glideRate = 0.5;
const landing = 900;
export const introDuration = landing / glideRate;
const out = cubicBezier(...ease.out);
const soft = cubicBezier(...ease.soft);
const resize = cubicBezier(...ease.resize);
const pop = spring({ ...springs.pop, keyframes: [0, 1] });

export function introFrame(elapsed) {
  const t = Math.min(elapsed * glideRate, landing);
  const progress = (start, duration) => Math.min(1, Math.max(0, (t - start) / duration));
  const reveal = soft(progress(128, 285));
  const peek = pop.next(t).value;
  const drift = 36 * (1 - reveal);
  return {
    phase: t < 575 ? "opening" : t < 625 ? "reveal" : "done",
    glide: resize(progress(475, landing - 475)),
    reveal,
    characterOpacity: out(progress(0, 125)),
    characterX: drift,
    characterY: 8 * (1 - peek),
    characterScale: 0.78 + 0.22 * peek,
    rotation: -12 * (1 - peek) + 4 * Math.sin(reveal * Math.PI),
    letterOpacity: out(progress(140, 180)),
    letterOffset: drift,
  };
}

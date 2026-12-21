// Adapted from Animate UI's home/orbit.tsx and intro.tsx (bb02a82).
// Copyright (c) 2025 Elliot Sutton. See public/assets/landing/animate-ui-LICENSE.md.
import { useSyncExternalStore } from "react";

export const easeOut = [0.23, 1, 0.32, 1];
export const stage = { width: 1200, height: 780 };
export const card = { width: 300, height: 188, gap: 16 };
export const scrollSpring = { stiffness: 160, damping: 32, mass: 0.4 };

const smooth = t => t * t * (3 - 2 * t);
const clamp = t => Math.min(1, Math.max(0, t));
export const entrance = p => smooth(clamp((p - 0.12) / 0.25));
export const settle = p => clamp((p - 0.86) / 0.12);
export const turn = p => clamp(p / 0.86) * Math.PI * 1.1;

export function placement(index, enter, settled, rotation, drift) {
  const angle = index / 9 * Math.PI * 2 + rotation + drift * (1 - settled);
  const depth = (Math.sin(angle) + 1) / 2;
  const reach = 0.3 + 0.7 * enter;
  const k = smooth(settled);
  const mix = (start, end) => start + (end - start) * k;
  const gridX = (index % 3 - 1) * (card.width + card.gap);
  const gridY = (Math.floor(index / 3) - 1) * (card.height + card.gap) + 40;
  return {
    x: mix(Math.cos(angle) * 400 * reach, gridX),
    y: mix(Math.sin(angle) * 240 * reach + 30, gridY),
    scale: mix(0.7 + 0.3 * depth, 1),
    blur: ((1 - depth) * 1.6 + (1 - enter) * 8) * (1 - k),
    opacity: mix((0.55 + 0.45 * depth) * enter, 1),
    rotateY: -Math.cos(angle) * 24 * (1 - k),
    z: k > 0.5 ? 30 : depth > 0.5 ? 20 : 5,
  };
}

function motionAllowed() {
  return document.documentElement.dataset.motion !== "off"
    && window.matchMedia?.("(prefers-reduced-motion: no-preference)").matches === true;
}

function watchMotion(onChange) {
  const preference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-motion"] });
  preference?.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    preference?.removeEventListener("change", onChange);
  };
}

export function useMotionAllowed() {
  return useSyncExternalStore(watchMotion, motionAllowed, () => false);
}

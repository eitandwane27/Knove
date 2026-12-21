import { useLayoutEffect, useRef, useState } from "react";
import { animate } from "motion";
import { introDuration, introFrame } from "../introMotion.js";
import { useMotionAllowed } from "../landingMotion.js";

export function useIntro(isLanding) {
  const allowed = useMotionAllowed();
  const logo = useRef(null);
  const [phase, setPhase] = useState(isLanding && allowed ? "opening" : "skip");
  const enabled = isLanding && allowed;

  useLayoutEffect(() => {
    if (!enabled) setPhase("skip");
  }, [enabled]);

  const play = enabled && phase !== "skip";
  useLayoutEffect(() => {
    if (!play) return;
    const slot = logo.current;
    const svg = slot.querySelector("svg");
    const character = svg.querySelector("[data-character]");
    const lettering = svg.querySelector("[data-lettering]");
    const mask = svg.querySelector("clipPath rect");
    let lastPhase = "opening";
    let start;

    // The slot stays in the navbar. Only the SVG moves, so resize measurements
    // always describe the resting position, even halfway through the glide.
    function measure() {
      const rect = slot.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      start = {
        x: width / 2 - rect.left - rect.width / 2,
        y: height / 2 - rect.top - rect.height / 2,
        scale: Math.min(width * 0.65, height * 0.46, 328) / rect.width,
      };
    }

    function draw(elapsed) {
      const frame = introFrame(elapsed);
      if (frame.phase !== lastPhase) {
        lastPhase = frame.phase;
        setPhase(frame.phase);
      }
      const remaining = 1 - frame.glide;
      const arc = 60 * Math.sin(Math.PI * frame.glide);
      svg.style.transform = remaining
        ? `translate(${start.x * remaining}px, ${start.y * remaining - arc}px) scale(${1 + (start.scale - 1) * remaining})`
        : "";
      character.style.opacity = frame.characterOpacity;
      character.setAttribute("transform",
        `translate(${16 + frame.characterX} ${28 + frame.characterY}) rotate(${frame.rotation}) scale(${frame.characterScale}) translate(-16 -28)`);
      mask.setAttribute("width", 73 * frame.reveal);
      lettering.style.opacity = frame.letterOpacity;
      lettering.setAttribute("transform", `translate(${frame.letterOffset} ${3 * (1 - frame.reveal)})`);
    }

    function skip(event) {
      if (event.key === "Escape" || event.key === "Tab") setPhase("skip");
    }
    function finish() {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("resize", measure);
      observer.disconnect();
      svg.style.transform = "";
      for (const group of [character, lettering]) {
        group.removeAttribute("transform");
        group.style.opacity = "";
      }
      mask.setAttribute("width", 73);
    }

    measure();
    draw(0);
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    observer.observe(document.documentElement);
    window.addEventListener("resize", measure);
    window.addEventListener("keydown", skip);
    const controls = animate(0, introDuration, {
      duration: introDuration / 1000, ease: "linear", onUpdate: draw, onComplete: finish,
    });
    return () => {
      controls.stop();
      finish();
    };
  }, [play]);

  return { phase: enabled ? phase : "skip", logo };
}

// The same vector stays in the home link throughout the opening.
export function Wordmark({ ref }) {
  return (
    <span className="knove-logo" ref={ref}>
      <svg viewBox="0 0 104 33" aria-hidden="true">
        <defs>
          <clipPath id="knove-reveal"><rect x="31" width="73" height="33" /></clipPath>
          <linearGradient id="knove-blue" x1="0" y1="0" x2=".58" y2="1">
            <stop stopColor="#0068eb"/><stop offset="1" stopColor="#0478fc"/>
          </linearGradient>
          <linearGradient id="knove-shine" x1=".5" y1="0" x2=".5" y2="1">
            <stop stopColor="#35a0ff"/><stop offset=".4" stopColor="#53b9ff"/><stop offset="1" stopColor="#178afa"/>
          </linearGradient>
        </defs>
        <g data-character="">
          <path fill="url(#knove-blue)" d="M.12 9.4C.77 5.78 7.54.34 13.65.34C17.78.34 20.35 2.6 20.35 6.29C20.35 8.6 18.97 10.17 18.57 11.94C18.45 12.55 18.91 12.84 19.41 12.2C22.16 8.74 24.17 5.97 28.22 5.97C30.81 5.97 32.47 7.91 31.75 10.46C30.76 13.95 26.53 16.69 24.87 18.77C23.95 19.92 24.16 20.89 25.83 21.18C27.58 21.48 30.5 20.93 30.5 23.52C30.5 26.43 26.47 31.26 23.5 31.26C20.16 31.26 17.08 26.89 13.99 26.89C10.68 26.89 9.79 32.54 5.41 32.54C2.68 32.54 1.07 30.8 1.52 28.66C1.96 26.51 4.35 24.4 6.97 19.51C8.18 17.24 9.19 15.26 9.19 13.76C9.19 11.75 7.93 11.43 6.29 11.71C4.91 11.94 3.5 12.48 2.4 12.4C.6 12.3-.22 11.07.12 9.4Z"/>
          <path fill="url(#knove-shine)" d="M.12 9.4C.77 5.78 7.54.34 13.65.34C17.78.34 20.35 2.6 20.35 6.29C18.37 2.44 5.8 2.5.12 9.4Z"/>
          <g fill="white">
            <path d="M17.14 15.01C18.79 15.22 18.32 18.09 17.94 19.67C17.5 21.54 16.26 23.1 14.67 22.92C13.18 22.76 12.52 20.96 13.12 18.71C13.66 16.63 15.45 14.8 17.14 15.01Z"/>
            <path d="M22.65 14.73C24.13 14.84 24.83 16.66 24.24 18.71C23.77 20.37 22.75 21.94 21.4 21.9C19.47 21.82 18.45 20.05 19.04 17.87C19.52 16.1 20.99 14.62 22.65 14.73Z"/>
          </g>
          <g fill="#103b84">
            <ellipse cx="17.26" cy="19.08" rx="1.02" ry="1.60" transform="rotate(15 17.47 19.08)"/>
            <ellipse cx="22.97" cy="18.47" rx="1.22" ry="1.44" transform="rotate(15 23.1 18.47)"/>
          </g>
        </g>
        <g data-lettering="" clipPath="url(#knove-reveal)" fill="#0c1f48" fillRule="evenodd">
          <path d="M31.59 27.47L34.28 15.64C34.6 14.27 35.49 13.52 36.89 13.52C38.08 13.52 38.9 14.04 39.01 15.16C40.61 13.95 42.12 13.43 44.08 13.43C47.94 13.43 49.99 16.24 48.95 21.44L47.64 28.02C47.33 29.42 46.31 30.04 44.83 30.04C43.31 30.04 42.77 29.13 43.06 27.53L44.38 20.62C44.78 18.5 44.26 17.14 42.45 17.14C40.19 17.14 38.52 19.22 37.98 21.69L36.56 27.99C36.25 29.37 35.33 30.05 33.79 30.05C32.13 30.05 31.24 29.12 31.59 27.47Z"/>
          <path d="M60.05 13.34C65.23 13.34 68.64 16.83 67.74 22.33C66.92 27.18 63.24 30.37 58.21 30.37C52.86 30.37 49.73 26.84 50.67 21.26C51.46 16.62 55.4 13.34 60.05 13.34ZM59.85 17.12C57.4 17.12 55.78 19.23 55.2 21.81C54.64 24.42 55.88 26.54 58.36 26.54C60.91 26.54 62.61 24.35 63.09 21.63C63.57 18.91 62.29 17.12 59.85 17.12Z"/>
          <path d="M68.86 16.01C68.31 14.12 69.55 13.35 71.11 13.35C72.85 13.35 73.73 14.28 74.01 15.97C74.62 19.01 75.08 22.13 75.31 25.54C77.96 21.52 80.05 18.01 81.62 15.13C82.4 13.71 83.26 13.2 84.67 13.2C86.62 13.2 87.6 14.63 86.7 16.15C84.04 21.14 81.03 26.13 77.94 28.97C76.9 29.94 75.74 30.3 74.36 30.3C72.35 30.3 71.43 29.43 71.17 27.74C70.66 23.73 69.97 19.73 68.86 16.01Z"/>
          <path d="M90.98 23.46C90.74 25.56 92.01 26.63 94.13 26.63C96.42 26.63 97.65 25.65 98.74 24.82C100.46 23.51 102.85 25.34 101.2 27.45C99.96 29.03 97.06 30.31 93.7 30.31C88.57 30.31 85.43 27.38 86.41 21.58C87.26 16.64 91.17 13.35 96.41 13.35C100.67 13.35 103.75 15.37 103.21 19.19C102.62 23.39 97.1 23.49 90.98 23.46ZM91.7 20.49C95.68 20.49 98.72 20.16 98.97 18.63C99.16 17.42 97.99 16.81 96.47 16.81C94.2 16.81 92.49 18.22 91.7 20.49Z"/>
        </g>
      </svg>
    </span>
  );
}

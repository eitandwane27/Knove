import { useEffect, useId, useRef, useState } from "react";
import { useInView } from "motion/react";
import { CodingBot } from "./HeroArt.jsx";
import "../moon.css";

function Flight() {
  const mask = useId();
  const sky = useRef(null);
  const [width, setWidth] = useState(1200);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(sky.current);
    return () => observer.disconnect();
  }, []);

  // Both the trail and the plane use the same path in local pixels.
  const narrow = width < 600;
  const loop = width * (narrow ? .14 : .18);
  const radius = Math.min(29, width * .048);
  const route = `M-45 92 C${width * .07} 8 ${loop - radius} 99 ${loop} 67
    c${radius * 1.5} -48 ${-radius * 1.5} -48 0 0
    C${width * .31} ${narrow ? 90 : 142} ${width * .34} 1 ${width * .5} 56
    S${width * .76} 115 ${width + 48} 13`.replace(/\s+/g, " ");

  return (
    <div className="moon-flight" aria-hidden="true" ref={sky}>
      <img src="/assets/landing/paper-plane.png" alt="" style={{ offsetPath: `path("${route}")` }} />
      <svg width="100%" height="130">
        <mask id={mask}>
          <path className="flight-reveal" d={route} pathLength="1" stroke="white" strokeWidth="6" fill="none" />
        </mask>
        <path className="flight-trail" d={route} mask={`url(#${mask})`} stroke="#80beff"
          strokeDasharray="6 10" strokeWidth="2" strokeLinecap="round" fill="none" />
        {[[.1, 99, 9], [narrow ? .28 : .38, 94, 8], [narrow ? .78 : .62, 48, 17], [narrow ? .9 : .72, 97, 9]].map(([x, y, size], index) => (
          <g key={index} transform={`translate(${x * width} ${y}) scale(${Math.min(size, width * .025)})`}>
            <path fill="#ffcd32" d="M0-1Q.18-.18 1 0Q.18.18 0 1Q-.18.18-1 0Q-.18-.18 0-1" />
            <g transform={`rotate(${[0, 130, -80, 200][index]})`}>
              <path className="star-glint" style={{ animationDelay: `-${index * 1.1}s` }}
                fill="#8cc4ff" d="M1.3-1.7Q1.36-1.3 1.7-1.25Q1.36-1.2 1.3-.8Q1.24-1.2 .9-1.25Q1.24-1.3 1.3-1.7" />
              <circle cx="1.9" cy="-.35" r=".13" fill="#f5ba42" />
              <circle cx="-1.15" cy=".95" r=".16" fill="#abcfff" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}

function MakerCredit() {
  return (
    <span className="moon-credit">
      Made by{" "}
      <svg viewBox="0 0 82 38" role="img" aria-label="Eitan">
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.3">
          <path d="M21 9C27 1 4 6 8 14Q10 17 17 15C1 17 -2 32 19 24L23 21" />
          <path d="M25 16Q18 33 32 20M27 10l.4-.7" />
          <path d="M38 6C35 13 25 36 40 21M29 14l16-3" />
          <path d="M50 17C47 11 36 24 41 26Q44 27 51 16Q46 33 57 20" />
          <path d="M59 15l-4 11C60 18 68 9 65 19S67 26 75 20" />
          <path d="M9 34Q36 28 66 31" strokeWidth="1.5" stroke="#79afe2" />
        </g>
        <path d="M75 2Q75 8 81 8Q75 9 74 15Q74 9 68 9Q74 8 75 2" fill="#efb539" />
      </svg>
    </span>
  );
}

export default function MoonFooter({ motion }) {
  const scene = useRef(null);
  const visible = useInView(scene, { amount: .5 });
  const [greeting, setGreeting] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);
  useEffect(() => {
    if (!greeting) return;
    const timer = setTimeout(() => setGreeting(false), 1200);
    return () => clearTimeout(timer);
  }, [greeting]);

  return (
    <footer ref={scene} className="moon-footer" data-motion-enabled={motion} data-visible={visible}>
      <Flight />
      <button type="button" aria-label="Wave to Mochi" className="moon-mochi"
        data-greeting={greeting} onClick={() => {
          setHintDismissed(true);
          setGreeting(true);
        }}>
        <span className="mochi-hint" aria-hidden="true" data-dismissed={hintDismissed}>
          <svg viewBox="0 0 100 60" fill="currentColor">
            <path d="M17 40C-2 42 -4 18 13 17C14 8 24 4 33 8C40 -2 60 -3 67 9C78 4 89 12 88 20C105 23 100 44 83 41C78 47 65 47 59 43C51 48 39 47 34 43C28 46 20 45 17 40Z" />
            <circle cx="60" cy="51" r="3.5" />
            <circle cx="54" cy="58" r="2" />
          </svg>
          <span>Tap me</span>
        </span>
        <CodingBot greeting={greeting} />
      </button>
      <small>© 2026 Knove <MakerCredit /></small>
    </footer>
  );
}

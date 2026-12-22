import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { Effects } from "@animate-ui/react/primitives/effects/effect";
import { mark } from "../knovePaths.js";
import "../heroMotion.css";

export function LaunchIcon() {
  return (
    <svg aria-hidden="true" className="launch-icon" viewBox="0 0 86 86">
      <g transform="rotate(43 43 43)">
        <g className="exhaust">
          <path fill="#ff964f" d="M34 61Q32 71 43 94 54 71 52 61Z" />
          <path fill="#ffe28a" d="M39 62q-1 9 4 20 5-11 4-20Z" />
          <g className="embers" opacity="0" fill="#ffad5c">
            <circle cx="37" cy="85" r="2" />
            <circle cx="47" cy="88" r="1.5" />
          </g>
        </g>
        <path fill="#1166cf" d="M29 37Q13 45 17 70L34 58h18l17 12Q73 45 57 37Z" />
        <rect x="31" y="54" width="24" height="12" rx="4" fill="#253e6c" />
        <path fill="#69bdff" d="M43-2C26 12 22 32 28 55q15 7 30 0C64 32 60 12 43-2Z" />
        <path fill="#3099ff" d="M43-2q18 28 4 60l11-3C64 32 60 12 43-2Z" />
        <path fill="#ff825c" d="M43-2q-9 7-13 19 13-4 26 0Q52 5 43-2" />
        <circle cx="43" cy="32" r="10" fill="white" />
        <circle cx="43" cy="32" r="6.5" fill="#204780" />
        <circle cx="41" cy="30" r="2" fill="#a6efff" />
      </g>
    </svg>
  );
}

export function Planet() {
  return (
    <svg className="orbit-planet" viewBox="0 0 196 138">
      <g transform="rotate(-21 96 73)">
        <ellipse cx="96" cy="73" rx="92" ry="17" fill="none" stroke="#9375ef" strokeWidth="6" />
        <circle cx="96" cy="73" r="54" fill="#b59aff" />
        <path d="M61 32Q104 46 143 47A54 54 0 0 0 61 32" fill="#d9caff" />
        <path d="M48 49q44 15 101 14l1 10Q88 74 44 59Z" fill="#cbb6ff" />
        <path d="M120 25C146 73 110 119 64 116A54 54 0 0 0 120 25" fill="#9674ed" />
        <path d="M49 99q29 11 80 13l-10 10q-31-2-56-6Z" fill="#ab89f5" />
        <path d="M4 73a92 17 0 0 0 184 0" stroke="#ffac68" strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M4 71a92 17 0 0 0 184 0" stroke="#ffdd97" strokeWidth="5" strokeLinecap="round" fill="none" />
        <path className="ring-glint" opacity="0" d="M4 71a92 17 0 0 0 184 0" pathLength="1"
          stroke="white" strokeDasharray=".15 1" strokeLinecap="round" strokeWidth="4" fill="none" />
      </g>
      <g className="little-moon">
        <circle cx="33" cy="22" r="11" fill="#78c2ff" />
        <path d="M36 11.5a11 11 0 0 1-10 19q13-1 10-19Z" fill="#329fff" />
      </g>
    </svg>
  );
}

export function Satellite() {
  return (
    <svg className="orbit-satellite" viewBox="0 -10 205 170">
      <g transform="rotate(23 100 84)">
        <rect x="35" y="83" width="136" height="9" rx="4" fill="#467ab4" />
        {[8, 139].map(x => (
          <g key={x} transform={`translate(${x} 62)`}>
            <rect width="56" height="57" rx="7" fill="#1567c6" />
            <rect width="56" height="52" rx="7" fill="#51acff" />
            <path d="M5 17h46M5 34h46M19 4v44M37 4v44" stroke="#bdecff" strokeWidth="2" />
          </g>
        ))}
        <rect x="90" y="37" width="22" height="34" rx="6" fill="#3872b0" />
        <rect x="85" y="106" width="32" height="22" rx="7" fill="#3872b0" />
        <rect x="75" y="53" width="52" height="66" rx="13" fill="#ff965b" />
        <rect x="75" y="53" width="43" height="61" rx="11" fill="#ffd277" />
        <circle cx="96" cy="79" r="13" fill="#fff5de" />
        <circle cx="96" cy="79" r="9" fill="#233f65" />
        <circle cx="93" cy="76" r="3" fill="#7adaff" />
        <path d="M89 101h14" stroke="#ff965b" strokeWidth="5" strokeLinecap="round" />
        <g className="dish">
          <path fill="#81baff" d="M68 17a31 31 0 0 0 62 0Z" />
          <ellipse cx="99" cy="17" rx="31" ry="8" fill="#d2eaff" />
          <path d="M99 17V-2" stroke="#3872b0" strokeWidth="4" strokeLinecap="round" />
          <circle className="beacon" cx="99" cy="-3" r="6" fill="#ff835a" />
          <g className="dish-signal" opacity="0" fill="none" stroke="#469ffc" strokeWidth="4" strokeLinecap="round">
            <path d="M88-14q11-10 22 0" />
            <path d="M80-22q19-17 38 0" />
          </g>
        </g>
      </g>
    </svg>
  );
}

function Terminal() {
  return (
    <svg className="orbit-terminal" viewBox="0 0 140 126">
      <g transform="rotate(12 70 63)">
        <rect x="15" y="16" width="111" height="91" rx="17" fill="#167ae4" />
        <rect x="12" y="10" width="111" height="91" rx="17" fill="#68baff" />
        <rect x="20" y="33" width="95" height="60" rx="10" fill="#275ba1" />
        <circle cx="28" cy="22" r="4" fill="#ff996a" />
        <circle cx="40" cy="22" r="4" fill="#ffe292" />
        <circle cx="52" cy="22" r="4" fill="#b6ffdc" />
        <g stroke="#eeffff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="m39 50 16 13-16 13" />
          <path className="terminal-cursor" d="M68 75h23" />
          <path className="terminal-code" d="M69 68l8-13m8 0 10 7-10 7" opacity="0" stroke="#9af2d3" strokeWidth="5" pathLength="1" />
        </g>
      </g>
    </svg>
  );
}

function Controller() {
  return (
    <svg className="orbit-controller" viewBox="0 0 160 140">
      <g className="gamepad">
        <rect x="36" y="19" width="28" height="20" rx="8" fill="#4087af" />
        <rect x="96" y="19" width="28" height="20" rx="8" fill="#4087af" />
        <path fill="#36b7a2" d="M43 36q-24 4-29 54c-5 34 14 37 28 23l19-20h38l19 20c14 14 33 11 28-23q-5-50-29-54Z" />
        <path fill="#82e4ca" d="M43 28q-24 4-29 54c-5 34 14 37 28 23l19-20h38l19 20c14 14 33 11 28-23q-5-50-29-54Z" />
        <path d="M38 57h24M50 45v24" stroke="#205876" strokeWidth="10" strokeLinecap="round" />
        <path d="M75 70h10" stroke="#36b7a2" strokeWidth="5" strokeLinecap="round" />
        <circle className="game-key" cx="103" cy="61" r="8" fill="white" />
        <circle className="game-key" cx="119" cy="48" r="8" fill="#ff865f" />
      </g>
    </svg>
  );
}

function Thoughts() {
  return (
    <>
      <g className="thinking-dots" fill="#68aff6" opacity="0">
        <circle cx="185" cy="25" r="4" />
        <circle cx="199" cy="19" r="5" />
        <circle cx="216" cy="17" r="6" />
      </g>
      <g className="idea-bulb" opacity="0">
        <g transform="rotate(18 202 19)">
          <path d="M195 31c0-6-9-8-9-19a16 16 0 1 1 32 0c0 11-9 13-9 19Z" fill="#ffb537" />
          <circle cx="201" cy="11" r="14" fill="#ffdd67" />
          <path d="M192 10q1-6 7-7m3 23v-8l-5-5m5 5 5-5" fill="none" stroke="#fff9d1" strokeWidth="3" strokeLinecap="round" />
          <path d="M196 31h12m-10 6h8" stroke="#558dd1" strokeWidth="5" strokeLinecap="round" />
          <path d="M202-12v-6m21 14 5-5m-47 5-5-5m-1 22h-6m60 0h6" stroke="#ffaf38" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </>
  );
}

export function CodingBot({ greeting = false, hero = false, reveal = false }) {
  return (
    <svg className="coding-bot" viewBox={hero ? "0 0 238 214" : "0 0 238 180"}>
      {hero && (
        <g className="workbench-cloud">
          <path d="M32 207a23 23 0 0 1-5-45 29 29 0 0 1 47-3 56 56 0 0 1 90 0 29 29 0 0 1 47 3 23 23 0 0 1-5 45Z" fill="#c5e5fc" />
          <path d="M32 201a21 21 0 0 1-5-41 29 29 0 0 1 47-5 56 56 0 0 1 90 0 29 29 0 0 1 47 5 21 21 0 0 1-5 41Z" fill="#fff" />
          <ellipse cx="119" cy="179" rx="76" ry="8" fill="#b6d9f7" opacity=".55" />
        </g>
      )}
      {hero && <Thoughts />}
      <path d="M78 155Q78 105 119 105T160 155" fill="#1165c4" />
      <g className="bot-head">
        <g className="bot-antenna">
          <path d="M119 39V18" stroke="#146ed4" strokeWidth="7" />
          <circle cx="119" cy="13" r="11" fill="#ff9c58" />
          <circle cx="116" cy="10" r="4" fill="#ffe1a1" />
          {reveal && <g className="idea-spark" fill="#ffca45">
            <path d="M119-15 Q124 8 147 13 Q124 18 119 41 Q114 18 91 13 Q114 8 119-15" stroke="#ffca45" strokeWidth="6" strokeLinejoin="round" />
            <path d="M74 0q2 10 11 12-9 2-11 12-2-10-11-12Q72 10 74 0m85-18q2 8 9 10-7 2-9 10-2-8-9-10 7-2 9-10" />
          </g>}
        </g>
        <rect x="37" y="63" width="164" height="39" rx="15" fill="#146ed4" />
        <rect x="49" y="32" width="140" height="97" rx="40" fill="#1989f3" />
        <rect x="49" y="31" width="140" height="89" rx="39" fill="#65bcff" />
        <path d="M69 48q7-8 23-8h11" stroke="#b7e4ff" strokeLinecap="round" strokeWidth="5" fill="none" />
        <rect x="64" y="51" width="110" height="59" rx="26" fill="#18375b" />
        <g className="bot-eyes" fill="#89f2ff">
          <rect x="88" y="70" width="11" height="19" rx="5.5" />
          <rect x="139" y="70" width="11" height="19" rx="5.5" />
        </g>
        {(hero || reveal) && <path className="happy-eyes" opacity="0" d="M85 82q8-15 16 0m35 0q8-15 16 0"
          fill="none" stroke="#89f2ff" strokeWidth="6" strokeLinecap="round" />}
        <path d={greeting ? "M109 86q10 14 20 0" : "M113 87q6 7 12 0"} fill="none" stroke="#89f2ff" strokeWidth="4" strokeLinecap="round" />
        <path d="M81 91h6m64 0h6" stroke="#ffad89" strokeWidth="4" strokeLinecap="round" />
      </g>
      <rect className="left-mitt" x="31" y="148" width="42" height="32" rx="16" fill="#52afff" />
      {greeting ? (
        <g className="bot-wave">
          <path d="M175 157Q205 159 218 123" stroke="#197fe7" strokeWidth="17" fill="none" />
          <rect x="201" y="91" width="37" height="45" rx="18" fill="#52afff" />
          <rect x="194" y="109" width="17" height="21" rx="8" fill="#52afff" />
          <path d="M210 105q2-6 9-6" stroke="#b7e4ff" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      ) : <rect className="right-mitt" x="165" y="148" width="42" height="32" rx="16" fill="#52afff" />}
      <path d="M67 180l-9-53q-2-11 10-11h102q12 0 10 11l-9 53Z" fill="#70a7ee" />
      <path d="M67 180l-9-49q-2-11 10-11h102q12 0 10 11l-9 49Z" fill="#c1e0ff" />
      <path fill="white" d={mark} transform="translate(107 161) scale(.033 -.033)" />
      <rect x="48" y="174" width="142" height="7" rx="3.5" fill="#89bcf5" />
    </svg>
  );
}

export default function HeroArt({ animate }) {
  const sky = useRef(null);
  const onScreen = useInView(sky);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const syncVisibility = () => setHidden(document.hidden);
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  return (
    <div ref={sky} className="hero-sky" aria-hidden="true" data-floating={onScreen && !hidden}>
      <svg className="sky-sparks" width="100%" height="100%" fill="#ffcb52">
        {[[8, 38], [26, 18], [74, 22], [91, 42], [26, 79], [74, 81]].map(([x, y], i) => (
          <svg key={x + "-" + y} x={x + "%"} y={y + "%"} width="15" height="15" viewBox="-8 -8 16 16">
            <path fill={i % 2 ? "#99cfff" : undefined} style={{ animationDelay: -i * 1.4 + "s" }}
              d="M0-7Q1-1 7 0Q1 1 0 7Q-1 1-7 0Q-1-1 0-7" />
          </svg>
        ))}
      </svg>
      <svg className="orbit-trails" viewBox="0 0 1440 840" preserveAspectRatio="none">
        <g fill="none" stroke="#c8e3ff" strokeWidth="2" strokeDasharray="5 10" strokeLinecap="round">
          <path d="M-55 154C301 109 63 509 418 659C595 734 563 939 323 1004S142 1174 218 1130S83 1033 -80 1270" />
          <path d="M1490 109Q1244 62 1264 314C1290 630 938 526 918 816S1394 960 1490 1240" />
        </g>
      </svg>
      <svg className="mobile-trails" viewBox="0 0 390 844" preserveAspectRatio="none">
        <g stroke="#c8e3ff" fill="none" strokeWidth="1.5" strokeDasharray="4 8" strokeLinecap="round">
          <path d="M-10 227Q52 183 60 164T170 74M401 255Q329 220 319 144T256 62" />
          <path d="M-10 592Q36 619 60 689C165 860 99 955 -10 1020M402 572Q346 614 329 705C231 879 319 975 402 983" />
        </g>
      </svg>
      <Effects asChild fade slide={{ offset: 16 }} holdDelay={80} initial={animate ? "hidden" : false}>
        <div className="planet"><Planet /></div>
        <div className="satellite"><Satellite /></div>
        <div className="terminal"><Terminal /></div>
        <div className="controller"><Controller /></div>
        <div className="workbench"><CodingBot hero /></div>
      </Effects>
    </div>
  );
}

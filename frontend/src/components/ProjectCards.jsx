import { useId, useState } from "react";
import { pilotEnabled } from "../pilot.js";
import { beginnerFaces } from "./BeginnerCards.jsx";
import "../projectCards.css";

function Basketball() {
  return (
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.4">
      <circle cx="20" cy="20" r="18" />
      <path d="M20 2v36M2 20h36M7 7q16 13 0 26M33 7q-16 13 0 26" />
    </svg>
  );
}

function Owl() {
  return (
    <svg viewBox="0 0 90 76" stroke="#051c1b" strokeWidth="2.5" strokeLinejoin="round">
      <path fill="#009183" d="M8 46Q0 22 24 14Q45 1 66 14Q90 22 82 46L77 42Q77 64 53 67L45 74L37 67Q13 64 13 42Z" />
      <path fill="white" d="M2 3L36 17L31 18L45 31L59 18L54 17L88 3L75 26Q86 51 57 53L45 68L33 53Q4 51 15 26Z" />
      {[false, true].map(flip => (
        <g key={String(flip)} transform={flip ? "translate(90 0) scale(-1 1)" : undefined}>
          <path fill="#ffce18" d="M17 21L42 33Q38 49 24 44Q14 40 17 21Z" />
          <circle cx="30" cy="35" r="6" fill="#101c1a" />
          <circle cx="33" cy="33" r="2.5" fill="white" stroke="none" />
        </g>
      ))}
      <path fill="#ffbd22" d="M45 37L53 47L45 61L37 47Z" />
    </svg>
  );
}

function Sun() {
  return (
    <svg viewBox="0 0 90 76" stroke="#372009" strokeWidth="1.8">
      <g fill="#ffdc20">
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} transform={`rotate(${22.5 * i} 45 38)`} d="M39 15L45 0L51 15Z" />
        ))}
      </g>
      <circle cx="45" cy="38" r="24" fill="#ff9919" />
      <path d="M21 38h48M45 14q-9 24 0 48M31 19q20 19 0 38M60 19q-24 19 0 38" fill="none" />
    </svg>
  );
}

function Scoreboard() {
  return (
    <>
      <div className="preview-title"><Basketball />Basketball scoreboard</div>
      <div className="preview-teams">
        <div><Owl />Owls<strong className="preview-score-flip"><span>72</span></strong></div>
        <div><Sun />Suns<strong>70</strong></div>
      </div>
    </>
  );
}

const players = [
  { name: "Mia", number: 11, skin: "#995132", hair: "#251b18", shirt: "#287659",
    cut: "M18 33Q8 26 14 21Q9 12 20 12Q20 3 30 6Q38 0 44 7Q57 3 57 13Q67 14 61 26L56 33L52 19Q46 24 42 19Q36 26 28 21L23 34Z" },
  { name: "Kai", number: 23, skin: "#ffbf91", hair: "#24212a", shirt: "#ff932a",
    cut: "M20 32C8 2 49 0 56 14L59 24Q48 24 47 16Q42 24 30 26L25 36Z" },
  { name: "Jo", number: 30, skin: "#ffb576", hair: "#b44217", shirt: "#13715d",
    cut: "M20 34Q12 27 17 17L12 11L24 12L19 4Q38 9 47 6Q65 4 55 20L55 33L50 19L27 23L24 34Z" },
];

function Portrait({ player: { name, hair, shirt, skin, cut } }) {
  return (
    <svg viewBox="0 0 72 60">
      {name === "Kai" && <path fill={hair} d="M29 16Q14 3 11 28Q8 44 0 43Q21 57 29 16" />}
      <path fill={shirt} d="M2 62Q5 50 32 48H42Q60 49 70 62" />
      <path fill={skin} stroke="#6c3421" strokeWidth=".8" d="M30 41L29 50Q37 58 44 51L44 46Q56 43 55 26Q55 11 37 11Q21 11 21 29Q12 26 18 37L24 38Z" />
      <path fill={hair} d={cut} />
      <path fill="none" stroke={hair} strokeLinecap="round" strokeWidth="2" d="M31 28l6-1M46 27l5 1M35 31v2M49 31v2" />
      <path fill="none" stroke="#833724" d="M42 31l2 5h-3" />
      <path fill="white" stroke="#833724" d="M35 38Q41 40 47 38Q42 47 35 38Z" />
    </svg>
  );
}

function Roster() {
  return (
    <>
      <div className="preview-title">
        <svg viewBox="0 0 48 40" fill="none" stroke="currentColor" strokeWidth="2.3">
          {[10, 38, 24].map(x => (
            <g key={x} transform={`translate(${x} ${x === 24 ? 12 : 8})`} fill="white">
              <circle r="6" /><path d="M-10 22Q-11 9 0 9Q11 9 10 22Z" />
            </g>
          ))}
        </svg>
        Team roster
      </div>
      {players.map(player => (
        <div className="preview-player" key={player.name}>
          <Portrait player={player} />
          <div>{player.name}<span>#{player.number}</span></div>
        </div>
      ))}
    </>
  );
}

function Court() {
  return (
    <>
      <div className="preview-title">
        <svg viewBox="0 0 40 30" stroke="currentColor" strokeWidth="2" fill="none">
          <rect x="1" y="2" width="38" height="26" rx="2" />
          <path d="M20 2v26M2 4q13 11 0 22M38 4q-13 11 0 22" />
          <circle cx="20" cy="15" r="4" />
        </svg>
        Half court
      </div>
      <svg className="preview-court-lines" viewBox="0 0 300 135">
        <g fill="none" stroke="white" strokeWidth="3">
          <path d="M19 136V14H281V136M77 14v19a73 73 0 0 0 146 0V14M136 17a14 10 0 1 0 28 0Z" />
          <path d="M78 99Q150 35 222 99" strokeDasharray="10 5" />
        </g>
        {[[150, 57], [74, 103], [226, 103]].map(([x, y], i) => (
          <g key={x}>
            <circle cx={x} cy={y} r="16" stroke="currentColor" strokeWidth="2.5" fill="white" />
            <text x={x} y={y + 7} textAnchor="middle" fontSize="20" fill="currentColor">{i + 1}</text>
          </g>
        ))}
      </svg>
      <div className="preview-ball"><Basketball /></div>
    </>
  );
}

function Boss() {
  return (
    <>
      <img src="/assets/landing/boss.webp" width="960" height="720" alt=""
        onError={event => { event.currentTarget.hidden = true; }} />
      <svg className="preview-ice" viewBox="0 0 90 48" fill="#d8ffff">
        <path opacity=".8" d="M0 12Q15 0 33 11C44 -5 66 6 65 19C91 13 89 47 66 39Q43 48 31 26Z" />
        <path d="M16 29l3 6 7 2-7 2-3 6-2-6-7-2 7-2ZM75 1l3 6 7 2-7 2-3 6-2-6-7-2 7-2Z" />
      </svg>
      <div className="preview-title">
        <svg viewBox="0 0 40 40">
          {[false, true].map(flip => (
            <g key={String(flip)} transform={flip ? "translate(40 0) scale(-1 1)" : undefined}>
              <path fill="#f7c354" d="M2 34L14 22L18 26L6 38Z" />
              <path fill="white" d="M11 22L32 2L38 2L38 8L18 29Z" />
              <path fill="#aac9d8" d="M14 25L38 2V8L18 29Z" />
              <path d="M8 19L21 32" stroke="#ffdb7f" strokeWidth="4" />
            </g>
          ))}
        </svg>
        Boss guide
      </div>
    </>
  );
}

const prices = [60, 43, 31, 38, 29];
const graphY = value => 20 + (60 - value) * 3.2;
const points = prices.map((value, i) => [65 + i * 76, graphY(value)]);
const [lastX, lastY] = points.at(-1);

function PriceTracker() {
  const gradient = useId();
  return (
    <>
      <div className="preview-title">
        <svg viewBox="0 0 48 40" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M3 28L7 12Q9 3 17 7Q24 10 31 7Q39 3 41 12L45 28Q44 39 36 32L31 26H17L12 32Q4 39 3 28Z" />
          <path d="M11 17h9M15.5 12.5v9M31 18v.5M36 14v.5M36 21v.5" />
        </svg>
        Game price tracker
      </div>
      <svg className="preview-chart" viewBox="0 0 410 185" fill="currentColor">
        <defs>
          <linearGradient id={gradient} x2="0" y2="1">
            <stop stopColor="#b4f5d1" /><stop offset="1" stopColor="#e6fcf1" />
          </linearGradient>
        </defs>
        {[60, 40, 20].map(value => (
          <g key={value}>
            <text x="0" y={graphY(value) + 8} fontSize="23" fontWeight="700">${value}</text>
            <path d={`M55 ${graphY(value)}h338`} stroke="#d6ede8" />
          </g>
        ))}
        <polygon points={`${points.join(" ")} ${lastX},148 65,148`} fill={`url(#${gradient})`} />
        <polyline points={points.join(" ")} pathLength="1" fill="none" stroke="currentColor" strokeWidth="5" />
        {points.map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" />)}
        <circle cx={lastX} cy={lastY} r="5" fill="#fff3b6" />
        <g transform={`translate(${lastX} ${lastY})`}>
          <g className="preview-value">
            <path fill="#ffea91" stroke="#ffc944" d="M-10 -35H-35Q-49 -35 -49 -49V-73Q-49 -87 -35 -87H23Q37 -87 37 -73V-49Q37 -35 23 -35H10L0 -20Z" />
            <text x="-6" y="-50" textAnchor="middle" fontSize="32" fill="#008346">${prices.at(-1)}</text>
          </g>
        </g>
      </svg>
    </>
  );
}

function ShotClock() {
  return (
    <>
      <div className="preview-title">Shot clock</div>
      <div className="preview-center">
        <strong className="clock-digits" aria-hidden="true">
          {["03", "02", "01", "00"].map(n => <span key={n}>{n}</span>)}
        </strong>
        <span>Final possession</span>
      </div>
    </>
  );
}

function FocusQuest() {
  return (
    <>
      <div className="preview-title">Study quest</div>
      <div className="preview-center">
        <div className="quest-label">Focus <span>8 / 10</span></div>
        <div className="quest-meter">{Array.from({ length: 10 }, (_, i) => <span key={i} />)}</div>
      </div>
    </>
  );
}

function PatchDiff() {
  return (
    <>
      <div className="preview-title">Patch diff</div>
      <div className="preview-center">
        {[10, 9].map(seconds => (
          <div className="patch-row" key={seconds}>
            <span>{seconds}s</span>
            <div>{Array.from({ length: Math.floor(27 / seconds) + 1 }, (_, i) => (
              <span key={i} style={{ left: `${i * seconds / 27 * 100}%`, animationDelay: `${i * seconds / 10}s` }} />
            ))}</div>
          </div>
        ))}
        <span>Ability uses in 27 seconds</span>
      </div>
    </>
  );
}

function Playtime() {
  return (
    <>
      <div className="preview-title">PC or Pass?</div>
      <div className="preview-center">
        <strong>₱30<span> / hour</span></strong>
        <span>₱900 game · 30 hours played</span>
      </div>
    </>
  );
}

const faces = pilotEnabled ? beginnerFaces : {
  score: Scoreboard, patch: PatchDiff, roster: Roster,
  clock: ShotClock, boss: Boss, price: PriceTracker,
  playtime: Playtime, court: Court, quest: FocusQuest,
};
export const projectIds = Object.keys(faces);

export function ProjectCard({ id, playing = false }) {
  const Face = faces[id];
  const [hovered, setHovered] = useState(false);
  return (
    <div className="project-card" data-preview={id}
      onPointerEnter={event => setHovered(event.pointerType === "mouse")}
      onPointerLeave={() => setHovered(false)}>
      <div className={`preview-face preview-${id}`}><Face playing={playing} paused={hovered} /></div>
    </div>
  );
}

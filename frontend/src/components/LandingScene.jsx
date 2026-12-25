import { useState } from "react";
import { AnimatePresence, motion, useIsPresent, useScroll, useTransform } from "motion/react";
import "../landingScene.css";

const preference = "knove.projectScene";

function initialScene() {
  try {
    return window.localStorage.getItem(preference) === "space" ? "space" : "sky";
  } catch {
    return "sky";
  }
}

export function useProjectScene() {
  const [scene, setScene] = useState(initialScene);

  function chooseScene(value) {
    setScene(value);
    try {
      window.localStorage.setItem(preference, value);
    } catch {
      // Browsers can restrict storage while still allowing an in-page selection.
    }
  }

  return [scene, chooseScene];
}

export function SceneSwitch({ scene, onChange, hidden = false }) {
  return (
      <div className="scene-switch" role="group" aria-label="Project background" data-scene={scene}
        hidden={hidden} inert={hidden}>
      <button type="button" aria-pressed={scene === "sky"} onClick={() => onChange("sky")}>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d="M20 2v3m10 7h-3M10 12H7m6-7 2 2m12-2-2 2" fill="none" stroke="#ff9823" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="20" cy="13" r="7.5" fill="#ffbf32" />
          <path d="M8 28a5.5 5.5 0 0 1-1-11 8 8 0 0 1 15.5 1A5 5 0 0 1 23 28Z" fill="white" stroke="#52a8f5" strokeWidth="2.2" />
          <path d="M8 25h15" stroke="#c8eaff" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        Sky
      </button>
      <button type="button" aria-pressed={scene === "space"} onClick={() => onChange("space")}>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path fill="#ffca52" stroke="#ee9d29" strokeWidth="1.2" d="M16 3A13 13 0 1 0 29 20 12 12 0 0 1 16 3Z" />
          <path fill="#9893ff" d="M23 2Q24 8 29 8Q24 9 23 14Q22 9 17 8Q22 7 23 2M29 12l1 2 2 1-2 1-1 2-1-2-2-1 2-1Z" />
        </svg>
        Space
      </button>
    </div>
  );
}

function Scenery({ space }) {
  const present = useIsPresent();
  return (
    <motion.div
      className={space ? "scene-space" : "scene-sky"}
      style={{ zIndex: present ? 0 : 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.42, ease: "easeInOut" }}
    >
      <svg className="scene-stars" width="100%" height="100%">
        <defs>
          <pattern id={space ? "night-stars" : "day-stars"} width="326" height="251" patternUnits="userSpaceOnUse">
            <path fill={space ? "#ffe6ad" : "#ffb341"} d="M54 84q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9" />
            <path fill="white" d="M261 176q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7" />
            {space && <path fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round"
              d="M18 29h.1M94 224h.1M143 114h.1M287 22h.1M164 192h.1M309 142h.1M193 59h.1M87 131h.1" />}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={space ? "url(#night-stars)" : "url(#day-stars)"} />
      </svg>
      {space ? (
        <svg className="constellation" viewBox="0 0 110 70">
          <path d="M4 36L28 54L46 26L83 46L100 19" stroke="#ffffff70" strokeWidth=".7" fill="none" />
          <path d="M4 36h.1M28 54h.1M46 26h.1M83 46h.1M100 19h.1" stroke="white" strokeWidth="3" strokeLinecap="round" />
        </svg>
      ) : (
        <svg className="scene-clouds" width="100%" height="100%">
          <defs>
            <symbol id="sky-cloud" viewBox="0 0 100 60">
              <path fill="white" d="M9 50a12 12 0 0 1 1-24 18 18 0 0 1 25-9 22 22 0 0 1 42 8 13 13 0 0 1 12 25Z" />
              <path d="M17 56h44m7 0h8" stroke="white" strokeWidth="2" strokeLinecap="round" />
            </symbol>
          </defs>
          <use href="#sky-cloud" x="-8%" y="17%" width="22%" height="22%" opacity=".5" />
          <use href="#sky-cloud" x="87%" y="11%" width="13%" height="18%" />
          <use href="#sky-cloud" x="-11%" y="58%" width="30%" height="36%" />
          <use href="#sky-cloud" x="83%" y="66%" width="32%" height="32%" />
          <use href="#sky-cloud" x="4%" y="79%" width="22%" height="24%" opacity=".55" />
        </svg>
      )}
      {["violet", "coral"].map(color => (
        <svg key={color} className={"scene-planet " + color} viewBox="0 0 100 100">
          <ellipse cx="50" cy="50" rx="47" ry="10" stroke="#fff1be" strokeWidth="5" fill="none" />
          <circle cx="50" cy="50" r="32" fill="currentColor" />
          <path d="M20 40Q42 63 79 36A32 32 0 0 1 20 62Z" fill="#4b339e" opacity=".19" />
          <path d="M30 38Q36 27 49 26" fill="none" stroke="white" opacity=".6" strokeWidth="5" strokeLinecap="round" />
          <path d="M3 50a47 10 0 0 0 94 0" fill="none" stroke="#fff1be" strokeWidth="5" />
        </svg>
      ))}
    </motion.div>
  );
}

export default function LandingScene({ hero, motionAllowed, scene = "sky" }) {
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const opacity = useTransform(scrollYProgress, [0, 0.95], [0, 1]);
  const scenery = <Scenery key={scene} space={scene === "space"} />;

  return (
    <motion.div className="scene-reveal" aria-hidden="true" data-scene={scene} style={{ opacity }}>
      <div className="scene-layers">
        {motionAllowed ? <AnimatePresence initial={false}>{scenery}</AnimatePresence> : scenery}
      </div>
    </motion.div>
  );
}

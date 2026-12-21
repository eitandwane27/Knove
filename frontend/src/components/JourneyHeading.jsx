import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import { ease, useTempoTransition } from "@animate-ui/react/utils/motion";
import { usePageVisible } from "@animate-ui/react/utils/use-page-visible";
import { LaunchIcon, Planet } from "./HeroArt.jsx";

const words = ["start.", "build.", "finish."];

function Star() {
  return (
    <svg viewBox="0 0 100 100">
      <path fill="#ff9d38" d="M45 10Q50 0 56 10L68 32L93 36Q102 38 95 47L77 65L81 90Q82 99 72 95L50 83L28 95Q18 99 19 90L23 65L5 47Q-2 38 7 36L32 32Z" />
      <path fill="#ffda58" d="M45 8Q50 0 56 8L68 31L95 35L72 59L76 85L50 73L24 85L28 59L5 35L32 31Z" />
      <path d="M38 45v7m24-7v7m-18 7q6 7 12 0" stroke="#582f21" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Journey() {
  const line = useRef(null);
  const onScreen = useInView(line);
  const visible = usePageVisible();
  const [step, setStep] = useState(0);
  const spread = useTempoTransition({ duration: 0.54, ease: ease.resize });
  const enter = useTempoTransition({ duration: 0.42, delay: 0.17, ease: ease.soft });
  const leave = useTempoTransition({ duration: 0.24, ease: ease.fill });

  // One clock keeps both lines together. Let the intro and bot nod settle first.
  useEffect(() => {
    if (!onScreen || !visible) return;
    const timer = setTimeout(() => setStep((step + 1) % words.length), step === 2 ? 4200 : 3000);
    return () => clearTimeout(timer);
  }, [step, onScreen, visible]);

  const gap = step * 0.39;
  return (
    <>
      <span className="journey-line" aria-hidden="true" ref={line}>
        <motion.span initial={false} animate={{ x: `${-gap}em` }} transition={spread}>Find a</motion.span>
        <span className="journey-icons">
          <motion.span initial={false} animate={{ x: `${-gap}em`, opacity: step ? 1 : 0, rotate: 12 - step * 12 }} transition={spread}>
            <Planet />
          </motion.span>
          <motion.span initial={false} animate={{ x: step === 1 ? "0.39em" : "0em" }} transition={spread}>
            <LaunchIcon />
          </motion.span>
          <motion.span initial={false} animate={{ x: step === 2 ? "0.82em" : "0em", opacity: step === 2 ? 1 : 0, rotate: step === 2 ? 0 : -28 }} transition={spread}>
            <Star />
          </motion.span>
        </span>
        <motion.span initial={false} animate={{ x: `${gap}em` }} transition={spread}>portfolio</motion.span>
      </span>
      <span className="journey-line" aria-hidden="true">
        <motion.span layout="position" transition={spread}>project you can</motion.span>
        <motion.span className="journey-word" layout="position" transition={spread}>
          {words.map((word, i) => (
            <motion.span key={word} initial={false}
              style={{ position: i === step ? "relative" : "absolute" }}
              animate={i === step ? { opacity: 1, y: 0 } : { opacity: 0, y: i === (step + 1) % words.length ? -10 : 10 }}
              transition={i === step ? enter : leave}>
              {word}
            </motion.span>
          ))}
        </motion.span>
      </span>
    </>
  );
}

export default function JourneyHeading({ animate }) {
  return (
    <h1 id="home-heading" tabIndex={-1} aria-label="Find a portfolio project you can finish.">
      {animate ? <Journey /> : (
        <>
          <span>Find a <LaunchIcon /> portfolio</span>{" "}
          <span>project you can finish.</span>
        </>
      )}
    </h1>
  );
}

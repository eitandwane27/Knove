"use client";

import { createContext, useContext, useLayoutEffect, useState } from "react";
import { motion, useAnimate, useIsPresent } from "motion/react";
import { Button } from "@animate-ui/react/primitives/buttons/button";
import { Particles, ParticlesEffect } from "@animate-ui/react/primitives/effects/particles";
import { SlidingNumber } from "@animate-ui/react/primitives/texts/sliding-number";
import { useMotionTokens } from "@animate-ui/react/utils/motion";
import { LaunchIcon } from "./HeroArt.jsx";
import "../quizMotion.css";

// AnimatePresence caches its custom data until exit. Preferences can change mid-step.
export const QuizTravel = createContext({ moving: false, direction: 0 });

function Sparks({ finish = false }) {
  return (
    <Particles className="quiz-sparks" aria-hidden="true" style={{ position: "absolute" }}>
      <ParticlesEffect className="quiz-star" count={finish ? 9 : 5} radius={finish ? 38 : 25}
        duration={0.46} holdDelay={0.012} delay={finish ? 0.19 : 0} />
    </Particles>
  );
}

export function OrbitProgress({ index, total, moving, launch, direction }) {
  const { spring } = useMotionTokens();
  // Both layers travel the same distance so the fill stays round at every step.
  const flight = {
    initial: moving && launch ? { x: "-100%" } : false,
    animate: { x: `${100 * (index + 1) / total - 100}%` },
    transition: moving ? spring.progress : { duration: 0 },
  };
  return (
    <>
      <span id="skill-count">
        Step {moving ? <SlidingNumber number={index + 1} initiallyStable transition={spring.slide} /> : index + 1} of {total}
      </span>
      <div className="skill-track" aria-hidden="true">
        <div className="orbit-clip"><motion.div className="orbit-fill" {...flight} /></div>
        <motion.div className="orbit-flight" {...flight}>
          <div key={index} className="orbit-rocket" data-flight={moving && direction || undefined}>
            <LaunchIcon />
            {moving && direction > 0 && index === total - 1 && <Sparks finish />}
          </div>
        </motion.div>
      </div>
    </>
  );
}

export function QuizPanel({ className, children, ...props }) {
  const present = useIsPresent();
  const { direction, moving, launch, index } = useContext(QuizTravel);
  const { transition, shift, ease } = useMotionTokens();
  const [entry, setEntry] = useState({ direction, launch });
  if (!moving && entry.direction) setEntry({ direction: 0, launch: false });
  const [panel, animate] = useAnimate();
  const travel = moving ? shift.step * direction : 0;
  const delay = moving && !entry.launch ? transition.panelOut.duration : 0;
  useLayoutEffect(() => {
    if (!moving) panel.animations.forEach(animation => animation.complete());
  }, [moving, panel]);
  // Respond only to actual input, never a session restore or Back.
  function respond(event) {
    if (!moving || !present) return;
    if (event.target.tagName === "SELECT") {
      animate(event.target, { opacity: [0.65, 1] }, transition.fade);
      return;
    }
    if (!panel.current.querySelector(".orbit-planet")?.getClientRects().length) return;
    if (index === 1 || index === 3) {
      animate(".dish", { rotate: [-48, -68, -48] }, { duration: 0.5, ease: ease.soft });
      animate(".dish-signal", { opacity: [0, 1, 0], scale: [0.55, 1.28] }, { duration: 0.55 });
    }
    if (index === 2 || index === 3) {
      const delay = index === 3 ? 0.11 : 0;
      animate(".ring-glint", { opacity: [0, 1, 1, 0], strokeDashoffset: [0.15, -1] }, { duration: 0.52, delay });
      animate(".little-moon", { rotate: [0, 360] }, { duration: 0.78, delay, ease: ease.resize });
    }
  }
  return (
    <motion.form {...props} ref={panel} onChange={respond} className={"skill-body " + className}
      inert={!present} aria-hidden={!present || undefined} aria-labelledby="quiz-heading"
      data-enter={moving && entry.direction || undefined}
      style={{ "--arrival": delay + "s" }}
      initial={travel ? { opacity: 0, x: travel } : false}
      animate={{ opacity: 1, x: 0, transition: moving ? { ...transition.panelIn, delay } : transition.instant }}
      exit={{ opacity: 0, x: -travel, transition: moving ? transition.panelOut : transition.instant }}>
      {children}
    </motion.form>
  );
}

export function QuizChoice({ name, value, checked, onChange, disabled, children, interest = false }) {
  const { moving } = useContext(QuizTravel);
  const { spring, transition, scale } = useMotionTokens();
  const [reacted, setReacted] = useState(false);
  if (reacted && (!moving || !checked)) setReacted(false);
  const showCheck = name !== "timeBudget" && !disabled;
  return (
    <motion.label className={interest ? "choice interest-pill" : "choice"}
      layout={moving && interest ? "position" : false} transition={spring.reflow}
      data-reacting={moving && reacted && checked || undefined}>
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled}
        required={!interest} onChange={() => {
          setReacted(moving);
          onChange(value);
        }} />
      {children}
      {showCheck && (
        <span className="quiz-check" aria-hidden="true">
          <motion.span className="quiz-mark" initial={false}
            animate={{ opacity: checked ? 1 : 0, scale: checked || !moving ? 1 : scale.icon }}
            transition={moving ? { ...spring.checkPop, opacity: transition.swap } : transition.instant}>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.6"
              strokeLinecap="round" strokeLinejoin="round"><path d="m4 10 4 4 8-9" /></svg>
          </motion.span>
          {moving && reacted && checked && <Sparks />}
        </span>
      )}
    </motion.label>
  );
}

export function QuizAction({ disabled, busy, children, ...props }) {
  const { moving } = useContext(QuizTravel);
  const { spring, transition } = useMotionTokens();
  return (
    <Button type="submit" className="btn btn--primary" disabled={disabled} {...props}
      {...(!moving || disabled ? { initial: false, whileTap: undefined } : {})}>
      <motion.span key={busy ? "loading" : "label"} className={busy ? "quiz-loading" : "quiz-label"}
        initial={busy && moving ? { opacity: 0, y: 5 } : false}
        animate={{ opacity: 1, y: moving && disabled && !busy ? 2 : 0 }}
        transition={moving ? (busy ? transition.swap : spring.entrance) : transition.instant}>
        {busy ? "Getting your project idea…" : children}
      </motion.span>
    </Button>
  );
}

// Adapted from Animate UI's home/orbit.tsx. See public/assets/landing/animate-ui-LICENSE.md.
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  motion, useAnimationFrame, useInView, useMotionValue, useMotionValueEvent,
  useScroll, useSpring, useTransform,
} from "motion/react";
import { Effect } from "@animate-ui/react/primitives/effects/effect";
import { card, entrance, placement, scrollSpring, settle, stage, turn, useMotionAllowed } from "../landingMotion.js";
import { ProjectCard, projectIds } from "./ProjectCards.jsx";

const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;

function OrbitCard({ index, enter, settled, rotation, drift, playing }) {
  const ref = useRef(null);
  const position = useTransform([enter, settled, rotation, drift], values => placement(index, ...values));
  const apply = useCallback(p => {
    if (!ref.current) return;
    const style = ref.current.style;
    style.transform = `perspective(900px) translate(${round(p.x, 1)}px, ${round(p.y, 1)}px) scale(${round(p.scale, 3)}) rotateY(${round(p.rotateY, 2)}deg)`;
    style.opacity = String(round(p.opacity, 3));
    style.filter = p.blur > 0.05 ? `blur(${round(p.blur, 1)}px)` : "none";
    style.zIndex = String(p.z);
  }, []);
  useMotionValueEvent(position, "change", apply);
  useLayoutEffect(() => apply(position.get()), [apply, position]);

  return (
    <div ref={ref} className="orbit-slot" style={{
      "--float-delay": `${-index * 1.7}s`,
      width: card.width, height: card.height, marginLeft: -card.width / 2, marginTop: -card.height / 2,
    }}>
      <ProjectCard id={projectIds[index]} playing={playing} />
    </div>
  );
}

function Headline({ progress, range, children }) {
  const opacity = useTransform(progress, range, [0, 1, 1, 0]);
  const y = useTransform(progress, range, [24, 0, 0, -24]);
  const filter = useTransform(progress, range, ["blur(8px)", "blur(0px)", "blur(0px)", "blur(8px)"]);
  return <motion.h2 style={{ opacity, y, filter }}>{children}</motion.h2>;
}

function OrbitStage({ scale }) {
  const ref = useRef(null);
  const onScreen = useInView(ref);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const progress = useSpring(scrollYProgress, scrollSpring);
  const enter = useTransform(progress, entrance);
  const settled = useTransform(progress, settle);
  const rotation = useTransform(progress, turn);
  const drift = useMotionValue(0);
  const elapsed = useRef(0);
  const [entered, setEntered] = useState(false);
  const playing = onScreen && entered;
  useMotionValueEvent(enter, "change", value => setEntered(value > 0.001));
  useAnimationFrame((_, delta) => {
    if (!onScreen || settled.get() !== 0) return;
    elapsed.current += delta;
    drift.set(elapsed.current * 0.00008);
  });

  const mascotScale = useTransform(progress, [0, 0.3, 0.86, 0.95], [0.8, 1, 1, 0.3]);
  const opacity = useTransform(progress, [0, 0.86, 0.94], [1, 1, 0]);
  const rotate = useTransform(progress, [0, 0.95], [-60, 240]);
  const rotateX = useTransform(progress, [0, 0.48, 0.95], [24, -12, 24]);
  const glow = useTransform(progress, [0, 0.3, 0.86, 0.95], [0.5, 1, 1, 0]);

  return (
    <section ref={ref} className="project-orbit" data-playing={playing} aria-label="Project previews">
      <div className="orbit-sticky">
        <div className="orbit-stage" style={{ ...stage, transform: `scale(${scale})` }}>
          <Headline progress={progress} range={[-0.01, 0, 0.78, 0.87]}>What could you build?</Headline>
          <Headline progress={progress} range={[0.9, 0.97, 1, 1.01]}>Find your next project.</Headline>
          <motion.div className="landing-glow" style={{ opacity: glow }} />
          <motion.div className="orbit-mascot" aria-hidden="true"
            style={{ scale: mascotScale, opacity, rotate, rotateX, transformPerspective: 1200 }}>
            <img src="/assets/landing/mochi.png" alt="" draggable="false" />
          </motion.div>
          {projectIds.map((id, index) => (
            <OrbitCard key={id} index={index} playing={playing} enter={enter} settled={settled} rotation={rotation} drift={drift} />
          ))}
        </div>
      </div>
    </section>
  );
}

function GridPreview({ id }) {
  const ref = useRef(null);
  const visible = useInView(ref);
  return (
    <div ref={ref} data-playing={visible} style={{ height: card.height + 20 }}>
      <ProjectCard id={id} playing={visible} />
    </div>
  );
}

function StaticGrid({ animate }) {
  const reveal = { inView: true, inViewMargin: "-48px", slide: { offset: 16 }, fade: true };
  const heading = <h2>What could you build?</h2>;
  return (
    <section className="project-grid" data-playing={animate ? undefined : false}>
      {animate ? <Effect asChild {...reveal} blur={{ initialBlur: 2 }}>{heading}</Effect> : heading}
      <div>
        {projectIds.map(id => animate ? (
          <Effect key={id} {...reveal} blur={{ initialBlur: 4 }}>
            <GridPreview id={id} />
          </Effect>
        ) : (
          <div key={id} style={{ height: card.height + 20 }}><ProjectCard id={id} /></div>
        ))}
      </div>
    </section>
  );
}

function stageScale() {
  if (typeof window === "undefined" || window.innerWidth < 768) return 0;
  return Math.max(0, Math.min(1, window.innerWidth / stage.width, (window.innerHeight - 80) / stage.height));
}

export default function ProjectOrbit() {
  const allowed = useMotionAllowed();
  const [scale, setScale] = useState(stageScale);
  useLayoutEffect(() => {
    const resize = () => setScale(stageScale());
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  return scale && allowed ? <OrbitStage scale={scale} /> : <StaticGrid key={String(allowed)} animate={allowed} />;
}

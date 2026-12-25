import { pilotEnabled } from "../pilot.js";
import { useLayoutEffect, useRef } from "react";
import { Button } from "@animate-ui/react/primitives/buttons/button";
import { useAnimate } from "motion/react";
import { useMotionTokens } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";
import { CHECKLIST } from "../routes.js";
import HeroArt from "./HeroArt.jsx";
import MoonFooter from "./MoonFooter.jsx";
import JourneyHeading from "./JourneyHeading.jsx";
import ProjectOrbit from "./ProjectOrbit.jsx";
import LandingScene from "./LandingScene.jsx";
import "../landing.css";

export default function LandingHero({ scene, phase = "skip", landingScroll, opening = 0 }) {
  const projects = useRef(null);
  const [hero, animate] = useAnimate();
  const allowed = useMotionAllowed();
  const { spring, transition, shift } = useMotionTokens();
  const ready = phase === "done" || phase === "skip";
  const press = allowed ? {} : { initial: false, whileTap: undefined };

  const played = useRef(0);
  useLayoutEffect(() => {
    if (!allowed) {
      hero.animations.forEach(animation => animation.complete());
      return;
    }
    if (!opening || played.current === opening) return;
    played.current = opening;
    [".hero-content h1", ".hero-content p", ".hero-content .landing-actions"].forEach((selector, i) => {
      animate(selector, { opacity: [0, 1], x: [-shift.step, 0] },
        { ...transition.panelIn, delay: i * 0.055 });
    });
    animate(".hero-sky", { opacity: [0, 1] }, transition.panelIn);
    animate(".workbench", { scale: [0.9, 1], opacity: [0, 1] },
      { ...spring.entrance, delay: 0.14, opacity: { ...transition.panelIn, delay: 0.14 } });
  }, [allowed, opening, hero, animate, shift, spring, transition]);

  function showProjects() {
    const section = projects.current;
    const offset = section.querySelector(".project-orbit") ? innerHeight * 0.24 : 0;
    section.focus({ preventScroll: true });
    if (landingScroll?.current) landingScroll.current.scrollTo(section, { offset });
    else window.scrollBy({ top: section.getBoundingClientRect().top + offset, behavior: "instant" });
  }

  const skillsLink = (
    <Button asChild {...press}>
      <a className="btn btn--primary" href={`#${CHECKLIST}`}>Check my skills</a>
    </Button>
  );

  return (
    <>
      {ready && <LandingScene scene={scene} hero={hero} motionAllowed={allowed} />}
      <section ref={hero} className="landing-copy" data-intro={phase} aria-labelledby="home-heading">
        {ready && <HeroArt animate={phase === "done"} />}
        <div className="hero-content" data-ready={ready}>
          <JourneyHeading animate={ready && allowed} />
          <p>
            {pilotEnabled ? "Tell us about your skills and interests." : "Tell us about your skills, interests and time."}{" "}
            <span>We’ll suggest one web project and a first step.</span>
          </p>
          <div className="landing-actions">
            {skillsLink}
            <Button asChild {...press}>
              <button type="button" className="btn btn--secondary" onClick={showProjects}>View projects</button>
            </Button>
          </div>
        </div>
      </section>
      <div className="landing-projects" ref={projects} tabIndex={-1}>
        <ProjectOrbit />
      </div>
      <div className="landing-actions landing-end">{skillsLink}</div>
      <MoonFooter motion={allowed} />
    </>
  );
}

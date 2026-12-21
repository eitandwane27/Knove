import { INTERESTS, PILOT_INTERESTS, TIME_BUDGETS } from "../quizOptions.js";
import { readableText, splitVersion, starterHeading } from "../briefText.js";
import { motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";

function Highlight({ icon, label, text, order = 0 }) {
  const moving = useMotionAllowed();
  const { spring, transition } = useMotionTokens();
  const delay = order * 0.08;
  if (!text) return null;
  return (
    <motion.section className="brief-highlight"
      initial={moving ? { opacity: 0.65, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={moving ? { ...spring.entrance, delay, opacity: { ...transition.reveal, delay } } : transition.instant}>
      <img src={`/assets/brief/${icon}.png`} width="52" height="52" alt="" />
      <div><h2>{label}</h2><p>{text}</p></div>
    </motion.section>
  );
}

export default function ProjectBrief({ recommendation, profile, saved, previous, headingRef, children }) {
  const moving = useMotionAllowed();
  const { spring, transition } = useMotionTokens();
  const { brief, source } = recommendation;
  const { tools, action } = splitVersion(brief.firstVersion);
  const visual = tools === "HTML and CSS";
  const interest = PILOT_INTERESTS[profile?.interest] ?? INTERESTS[profile?.interest];
  const topic = [interest, TIME_BUDGETS[profile?.timeBudget]].filter(Boolean).join(" · ");
  const extras = [
    ["How to test it", brief.demoTarget],
    ["Why it fits you", brief.whyItFits],
    ["What you’ll practice", brief.practiceNext, tools],
    ["Ways to improve it later", brief.stretchFeature],
  ];

  return (
    <ReducedMotionConfig>
      <article className="wrap project-brief" aria-labelledby="brief-heading">
        <header className="brief-intro">
          <motion.img className="brief-art" src="/assets/brief/idea.png" width="160" height="160" alt=""
            initial={moving ? { opacity: 0, y: 16, scale: 0.9 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={moving ? { ...spring.entrance, opacity: transition.reveal } : transition.instant} />
          <div>
            <div className="brief-meta">{saved ? "Saved project" : topic || "Your project idea"}{source === "sample" && " · Starter brief"}</div>
            <h1 id="brief-heading" ref={headingRef} tabIndex={-1}>{readableText(brief.title)}</h1>
            <p>{readableText(brief.realLifeExample) || action}</p>
            {previous && <p className="brief-previous">This idea is based on your previous answers.</p>}
          </div>
        </header>
        <div className="brief-sheet">
          {brief.realLifeExample && <Highlight icon="action" label={visual ? "What it looks like" : "How it works"} text={action} />}
          <Highlight icon="design" label="Design direction" text={readableText(brief.portfolioProof)} order={1} />
          <Highlight icon="start" label="Your first step" text={readableText(brief.firstTask)} order={2} />
          <div className="brief-actions">{children}</div>
        </div>
        <div className="brief-extras">
          {visual && (
            <details>
              <summary>How do I make my first page?</summary>
              <p>Open a text editor and save a new file as <code>index.html</code>. Add this line and save again.</p>
              <p><code>{starterHeading(brief.firstTask)}</code></p>
              <p>Open the file in your browser to see your heading. Try changing the words, saving the file and refreshing the page.</p>
            </details>
          )}
          {extras.map(([label, text, stack]) => text && (
            <details key={label}>
              <summary>{label}</summary>
              <p>{readableText(text)}</p>
              {stack && <p>Tools to use — {stack}</p>}
            </details>
          ))}
        </div>
      </article>
    </ReducedMotionConfig>
  );
}

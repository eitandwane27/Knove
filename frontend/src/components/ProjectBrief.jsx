import { pilotEnabled } from "../pilot.js";
import { useState } from "react";
import { INTERESTS, PILOT_INTERESTS, TIME_BUDGETS } from "../quizOptions.js";
import { readableText, splitVersion, starterHeading } from "../briefText.js";
import { motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";

const levels = {
  guided: [1, "HTML and CSS only", "Build a small page with a heading and a few lines of text. Use color, spacing and type to make the key detail stand out."],
  page: [2, "HTML and CSS only", "Design a responsive page. Arrange the same content so it’s easy to read on a phone and a laptop."],
  click: [3, "Basic JavaScript", "Make the page respond to clicks. Each choice shows a preset result in the same spot."],
  update: [4, "JavaScript calculations and counters", "Use input or clicks to calculate a result or update a value. Show the change on the page right away."],
};

const interactions = {
  click: {
    example: "Choices and results",
    build: "Connect the buttons",
    logic: "Give each button a click handler that replaces the text in one shared result area.",
    test: "Click the same button twice. Its result should appear only once.",
    question: "What if a button shows the wrong result?",
    hint: "Check which button triggered the click and which result it picked. If the right text appears alongside the old text, replace the contents of the result area each time.",
  },
  update: {
    example: "Example run",
    build: "Update the result",
    logic: "On each change, work out the next value from the current inputs or count, then display it.",
    test: "Try a different input or one more click. Predict the result first, then compare it with what you see.",
    question: "What if the result is off?",
    hint: "Check the starting value, the change and the result separately. If the math looks right, check that the page displays the new value after each action.",
  },
};

function ExerciseIntro() {
  const [show] = useState(() => {
    try { return !sessionStorage.getItem("knove.exerciseIntro"); }
    catch { return true; }
  });
  return show && <p>Your first coding exercise is a chance to practice the skills you’ll use in a portfolio project later.</p>;
}

function Highlight({ moving, icon, label, text, order = 0 }) {
  const { spring, transition } = useMotionTokens();
  const delay = order * 0.08;
  const lines = [text].flat().filter(Boolean);
  if (!lines.length) return null;
  return (
    <motion.section className="brief-highlight"
      initial={moving ? { opacity: 0.65, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={moving ? { ...spring.entrance, delay, opacity: { ...transition.reveal, delay } } : transition.instant}>
      <img src={`/assets/brief/${icon}.png`} width="52" height="52" alt="" />
      <div><h2>{label}</h2>{lines.map((line, index) => <p key={index}>{line}</p>)}</div>
    </motion.section>
  );
}

export default function ProjectBrief({ recommendation, profile, saved, checklist, previous, headingRef, children }) {
  const moving = useMotionAllowed();
  const { spring, transition } = useMotionTokens();
  const animateParts = moving && !saved;
  const { source } = recommendation;
  const tracking = saved && checklist;
  // The saved checklist already displays these instructions.
  const brief = tracking
    ? { ...recommendation.brief, firstTask: undefined, portfolioProof: undefined, demoTarget: undefined }
    : recommendation.brief;
  const version = splitVersion(brief.firstVersion);
  const tools = version.tools;
  const action = tracking && recommendation.stepKeys?.includes("firstVersion") ? "" : version.action;
  const pilot = Boolean(recommendation.deliveredMode);
  // Original ideas use a title slug for directionId and carry the row in conceptId.
  const row = recommendation.deliveredMode === "original"
    ? recommendation.conceptId?.split("-").at(-1) : recommendation.directionId;
  const level = pilot && Object.hasOwn(levels, row) ? levels[row] : null;
  const interaction = level && interactions[row];
  const exercise = level?.[0] === 1;
  const visual = tools === "HTML and CSS";
  const interest = PILOT_INTERESTS[profile?.interest] ?? INTERESTS[profile?.interest];
  const duration = pilotEnabled && profile?.level === "beginner" ? null : TIME_BUDGETS[profile?.timeBudget];
  const topic = [interest, duration].filter(Boolean).join(" · ");
  const extras = [
    [interaction?.question, interaction?.hint],
    ["Design tip", interaction && brief.portfolioProof],
    ["How to test it", !pilot && brief.demoTarget],
    ["Why it fits you", brief.whyItFits],
    ["What you’ll practice", brief.practiceNext, tools],
    ["Ways to improve it later", brief.stretchFeature],
  ];

  return (
    <ReducedMotionConfig>
      <motion.article className="wrap project-brief" aria-labelledby="brief-heading"
        initial={moving && saved ? { opacity: 0.35, y: 8 } : false}
        animate={{ opacity: 1, y: 0 }} transition={moving ? transition.panelIn : transition.instant}>
        <header className="brief-intro">
          <motion.img className="brief-art" src="/assets/brief/idea.png" width="160" height="160" alt=""
            initial={animateParts ? { opacity: 0, y: 16, scale: 0.9 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={moving ? { ...spring.entrance, opacity: transition.reveal } : transition.instant} />
          <div>
            <div className="brief-meta">{saved ? "Saved project" : topic || "Your project idea"}{exercise && " · Coding exercise"}{source === "sample" && " · Starter brief"}</div>
            <h1 id="brief-heading" ref={headingRef} tabIndex={-1}>{readableText(brief.title)}</h1>
            {(brief.realLifeExample || action) && <p>{readableText(brief.realLifeExample) || action}</p>}
            {previous && <p className="brief-previous">This idea is based on your previous answers.</p>}
          </div>
        </header>
        {level && (
          <details className="brief-level" key={recommendation.conceptId} onToggle={event => {
            if (exercise && !saved && event.currentTarget.open) {
              try { sessionStorage.setItem("knove.exerciseIntro", "1"); }
              catch { /* Storage may be disabled. */ }
            }
          }}>
            <summary><span>Level {level[0]}</span> {level[1]}</summary>
            <p>{level[2]}{level[0] > 2 && tools && tools !== "JavaScript" && <> Use {tools} for this project.</>}</p>
            {exercise && !saved && <ExerciseIntro key={recommendation.conceptId} />}
          </details>
        )}
        <div className="brief-sheet">
          {interaction ? <>
            <Highlight moving={animateParts} icon="action" label={interaction.example} text={action.split(" / ")} />
            <Highlight moving={animateParts} icon="start" label={interaction.build} text={[readableText(brief.firstTask), interaction.logic]} order={1} />
            <Highlight moving={animateParts} icon="action" label="How to test it" text={[readableText(brief.demoTarget), interaction.test]} order={2} />
          </> : pilot ? <>
            <Highlight moving={animateParts} icon="action" label="What to show" text={action} />
            <Highlight moving={animateParts} icon="start" label="Start here" text={readableText(brief.firstTask)} order={1} />
            <Highlight moving={animateParts} icon="action" label="You’re done when" text={readableText(brief.demoTarget)} order={2} />
            <Highlight moving={animateParts} icon="design" label="Design tip" text={readableText(brief.portfolioProof)} order={3} />
          </> : <>
            {brief.realLifeExample && <Highlight moving={animateParts} icon="action" label={visual ? "What it looks like" : "How it works"} text={action} />}
            <Highlight moving={animateParts} icon="design" label="Design direction" text={readableText(brief.portfolioProof)} order={1} />
            <Highlight moving={animateParts} icon="start" label="Your first step" text={readableText(brief.firstTask)} order={2} />
          </>}
          {tracking}
          <div className="brief-actions">{children}</div>
        </div>
        <div className="brief-extras">
          {(exercise || (!pilot && visual)) && (
            <details>
              <summary>How do I make my first page?</summary>
              <p>Open a text editor and save a new file as <code>index.html</code>. Add this line and save again.</p>
              <p><code>{starterHeading(recommendation.brief.firstTask)}</code></p>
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
      </motion.article>
    </ReducedMotionConfig>
  );
}

import { useState } from "react";
import { AnimatePresence, useIsPresent } from "motion/react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";
import { OrbitProgress, QuizAction, QuizChoice, QuizPanel, QuizTravel } from "./QuizMotion.jsx";
import {
  BEGINNER_CAPABILITIES, capabilityFor, chooseCapability, canRequestIdea,
  BRANCHES, DESCRIPTIONS, EXPERIENCE, FRAMEWORKS, INTERESTS, PILOT_INTERESTS, LEVELS, LEVEL_QUESTION, STEPS, TIME_BUDGETS, answerStep, pageOnly,
} from "../quizOptions.js";
import { pilotEnabled } from "../pilot.js";
import { HOME, PROFILE, skillRoute } from "../routes.js";
import { Planet, Satellite } from "./HeroArt.jsx";
import InterestPicker from "./InterestPicker.jsx";

function QuizProgress({ skillIndex, onStartOver, submitting, travel }) {
  const total = STEPS + 1;
  const back = skillIndex ? skillRoute(skillIndex - 1) : HOME;
  return (
    <div className="skill-progress">
      <a href={"#" + back}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
          strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 12H4m7-7-7 7 7 7" />
        </svg>
        Back
      </a>
      <OrbitProgress index={skillIndex} total={total} {...travel} />
      <button disabled={submitting} type="button" onClick={onStartOver}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
          strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 4v6h6M3.5 10a9 9 0 1 1 1.6 7.8" />
        </svg>
        Start over
      </button>
    </div>
  );
}

function RadioChoices({ name, options, value, onChange, descriptions }) {
  const unavailable = id => pilotEnabled && name === "level" && id !== "beginner";
  return (
    <div className="choices">
      {Object.entries(options).map(([id, label]) => (
        <QuizChoice key={id} name={name} value={id} checked={value === id} onChange={onChange}
          disabled={unavailable(id)}>
          {descriptions && <img className="choice-art" src={`/assets/quiz/${id}.webp`} alt="" />}
          <span>{label}{descriptions && <span className="choice-description">
            {unavailable(id) ? "Unavailable in this pilot" : descriptions[id]}
          </span>}</span>
        </QuizChoice>
      ))}
    </div>
  );
}

const capabilityQuestion = {
  id: "capability",
  question: "What’s the most advanced thing you’ve built on your own?",
  example: "Choose the highest one you’ve done, even if it was a small practice project.",
};

function CapabilityChoices({ answer, onChange }) {
  return (
    <div className="choices capability-options">
      {Object.entries(BEGINNER_CAPABILITIES).map(([row, { label, example }]) => (
        <QuizChoice key={row} name="capability" value={row} checked={answer === row} onChange={onChange}>
          <span>{label}{example && <span className="choice-description">{example}</span>}</span>
        </QuizChoice>
      ))}
    </div>
  );
}

function SkillQuestion({ skillIndex, profile, onChange, onContinue, ideaHref, previousIdea }) {
  const present = useIsPresent();
  const choosingLevel = skillIndex === 0;
  const choosingCapability = pilotEnabled && skillIndex === 1;
  const { id, question, example } = choosingLevel ? LEVEL_QUESTION
    : choosingCapability ? capabilityQuestion : BRANCHES[profile.level][skillIndex - 1];
  const answer = choosingLevel ? profile.level : choosingCapability ? capabilityFor(profile.skills) : profile.skills[id];
  const number = skillIndex + 1;

  function advance(event) {
    event.preventDefault();
    if (answer) onContinue();
  }

  return (
    <QuizPanel className={choosingLevel ? "level-question" : "checklist-question"} onSubmit={advance}>
      <header>
        <h1 id={present ? "quiz-heading" : undefined} tabIndex={-1} aria-describedby="skill-count skill-example">{question}</h1>
        <p className="skill-example" id={present ? "skill-example" : undefined}>{choosingLevel && pilotEnabled ? "This pilot is for beginners learning web development." : example}</p>
      </header>
      <fieldset className="skill-options" key={id} aria-labelledby="quiz-heading" aria-describedby="skill-example">
        {!choosingLevel && (
          <div className="question-art" aria-hidden="true" data-question={skillIndex}>
            <Planet />
            <Satellite />
          </div>
        )}
        {choosingCapability ? (
          <CapabilityChoices answer={answer} onChange={row => onChange(chooseCapability(profile, row))} />
        ) : (
          <RadioChoices name={id}
            options={choosingLevel ? EXPERIENCE : LEVELS} value={answer}
            descriptions={choosingLevel ? DESCRIPTIONS : undefined}
            onChange={value => onChange(answerStep(profile, skillIndex, value))} />
        )}
      </fieldset>
      <QuizAction disabled={!answer}>
        {number === STEPS ? "Continue to interests" : "Continue"}
      </QuizAction>
      {ideaHref && (
        <a className="skill-idea" href={ideaHref}>
          {previousIdea ? "View previous idea" : "View project idea"}
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
            strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12h16m-7-7 7 7-7 7" />
          </svg>
        </a>
      )}
      <details key={id + "-hint"}>
        <summary>What if I used AI or guides?</summary>
        <p>You can use guides or AI and still work independently if you can adapt the code and fix problems yourself. If you need a walkthrough, that counts as help.</p>
      </details>
    </QuizPanel>
  );
}

export default function QuizForm(props) {
  const index = props.skillIndex ?? STEPS;
  const moving = useMotionAllowed();
  const [travel, setTravel] = useState(() => {
    const launch = moving && index === 0 && Boolean(props.fromLanding);
    return { index, launch, direction: launch ? 1 : 0 };
  });
  if (index !== travel.index || (!moving && travel.direction)) {
    setTravel({ index, launch: false, direction: moving ? Math.sign(index - travel.index) : 0 });
  }
  const navigation = { ...travel, moving };
  return (
    <ReducedMotionConfig>
      <div className="wrap skill-question">
        <QuizProgress skillIndex={index} travel={navigation} onStartOver={props.onStartOver} submitting={props.submitting} />
        <div className="quiz-stage">
          <QuizTravel value={navigation}>
            <AnimatePresence>
              {index === STEPS
                ? <Interests key={index} {...props} />
                : <SkillQuestion key={index} {...props} />}
            </AnimatePresence>
          </QuizTravel>
        </div>
      </div>
    </ReducedMotionConfig>
  );
}

function Interests(props) {
  const { profile, ideaHref, previousIdea, onChange, onSubmit, submitting, error, noMatches } = props;
  const htmlOnly = pageOnly(profile);
  const canSubmit = canRequestIdea(profile) && !noMatches;

  return (
    <QuizPanel className="interest-body interest-step" onSubmit={onSubmit} aria-busy={submitting || undefined}>
      <InterestPicker options={props.interests ?? (pilotEnabled ? PILOT_INTERESTS : INTERESTS)}
        value={profile.interest} htmlOnly={htmlOnly} disabled={submitting}
        onChange={interest => onChange({ ...profile, interest })} />
      {!pilotEnabled && (
        <div className="preferences">
          <fieldset disabled={submitting}>
            <legend>How much time do you have?</legend>
            <RadioChoices name="timeBudget" options={TIME_BUDGETS} value={profile.timeBudget}
              onChange={timeBudget => onChange({ ...profile, timeBudget })} />
          </fieldset>
          {profile.level !== "beginner" && (
            <div className="field">
              <label htmlFor="framework">Preferred framework (optional)</label>
              <select id="framework" name="framework" value={profile.framework} disabled={submitting}
                onChange={event => onChange({ ...profile, framework: event.target.value })}>
                {Object.entries(FRAMEWORKS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
          )}
        </div>
      )}
      {error && <p className="flow-message" role="alert">{error} {noMatches && <a href={"#" + PROFILE}>View saved projects</a>}</p>}
      {props.remindToSave && (
        <p id="save-previous" className="save-reminder">
          Want to keep your <a href={ideaHref}>previous idea</a>? Save it first.
        </p>
      )}
      <QuizAction busy={submitting} aria-describedby={props.remindToSave ? "save-previous" : undefined}
        disabled={!canSubmit || submitting}>
        {ideaHref ? "Get a new idea" : pilotEnabled ? "See my project idea" : "See a project idea"}
      </QuizAction>
      {ideaHref && !props.remindToSave && <a className="skill-idea" href={ideaHref}>{previousIdea ? "View previous idea" : "View project idea"}</a>}
      {submitting && <span className="visually-hidden" role="status">Getting your project idea…</span>}
    </QuizPanel>
  );
}

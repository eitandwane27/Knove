import { useLayoutEffect, useRef } from "react";
import { motion } from "motion/react";
import { useMotionTokens } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";
import { readableText, splitVersion } from "../briefText.js";

export function SaveError({ error, retry }) {
  return error && <div className="focus-error" role="alert">
    {error.message} <button type="button" onClick={retry}>Retry</button>
  </div>;
}

function ProgressFill({ fraction }) {
  const moving = useMotionAllowed();
  const { transition } = useMotionTokens();
  return <span className="focus-progress" aria-hidden="true">
    <motion.span className="focus-progress-fill" initial={false} animate={{ scaleX: fraction }}
      transition={moving ? transition.fill : transition.instant} />
  </span>;
}

export default function ProjectChecklist({ project, pending, error, onStep }) {
  const { _id, brief, stepKeys = [], completedStepKeys = [] } = project;
  const edited = useRef(null);
  useLayoutEffect(() => {
    if (pending || !edited.current) return;
    if (document.activeElement === document.body) edited.current.focus({ preventScroll: true });
    edited.current = null;
  }, [pending]);

  if (!stepKeys.length) return null;
  const done = stepKeys.filter(key => completedStepKeys.includes(key)).length;
  return (
    <section className="focus-checklist" aria-label="Project checklist">
      <div><h3>Project checklist</h3><span role="status">{pending?.key ? "Saving…" : done + " of " + stepKeys.length}</span></div>
      <progress aria-label="Completed steps" max={stepKeys.length} value={done} />
      <ProgressFill fraction={done / stepKeys.length} />
      {stepKeys.map(key => (
        <label key={key}>
          <input type="checkbox" checked={completedStepKeys.includes(key)} disabled={!!pending}
            onChange={event => {
              if (event.target === document.activeElement) edited.current = event.target;
              onStep(_id, key, event.target.checked);
            }} />
          <span>{key === "firstVersion" ? splitVersion(brief[key]).action : readableText(brief[key])}</span>
        </label>
      ))}
      {error?.key && <SaveError error={error} retry={() => onStep(_id, error.key, error.completed)} />}
    </section>
  );
}

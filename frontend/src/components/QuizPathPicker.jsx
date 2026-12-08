import { useEffect, useState } from "react";
import FlowActions from "./FlowActions.jsx";

const PATHS = [
  { id: "checklist", title: "I know what I’ve built", description: "Pick the coding tasks you’ve done before.", image: "toolkit" },
  { id: "guided", title: "Help me figure it out", description: "Go through a few examples, one at a time.", image: "robot" },
];

export default function QuizPathPicker({ onChoose }) {
  const [path, setPath] = useState("");

  useEffect(() => {
    const motionUrl = new URL("/assets/motion/motion.js", window.location.origin);
    import(/* @vite-ignore */ motionUrl.href).then(({ init }) => init());
  }, []);

  function continueToQuiz(event) {
    event.preventDefault();
    if (path) onChoose(path);
  }

  return (
    <section className="flow-page hero" data-enter data-enter-whole aria-labelledby="path-heading">
      <form className="flow-page" onSubmit={continueToQuiz}>
        <div className="wrap flow-content">
          <header className="flow-intro">
            <h1 id="path-heading" tabIndex={-1}>Find a portfolio project you can finish</h1>
            <p className="hero__lead">
              Tell us what you’ve built, what you’re into, and how much time you have.<br />
              Get one project idea and a first version you can demo.
            </p>
          </header>
          <fieldset className="quiz-paths hero__media" data-enter-media>
            <legend className="visually-hidden">Choose how to rate your skills</legend>
            {PATHS.map(option => (
              <label className="path-choice" key={option.id}>
                <input type="radio" name="path" value={option.id} checked={path === option.id} onChange={() => setPath(option.id)} required />
                <span className={`path-art path-art--${option.image}`}>
                  <img className="path-illustration" src={`/assets/${option.image}.png`} width="220" height="149" alt="" />
                  <span className="path-indicator" aria-hidden="true" />
                </span>
                <span className="path-copy"><strong>{option.title}</strong><span>{option.description}</span></span>
              </label>
            ))}
          </fieldset>
        </div>
        <FlowActions>
          <button className="btn btn--primary" type="submit" disabled={!path}>Continue</button>
        </FlowActions>
      </form>
    </section>
  );
}

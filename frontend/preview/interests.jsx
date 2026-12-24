import { useState, useEffect } from "react";
import "@fontsource-variable/gabarito";
import "../src/styles.css";
import "./preview.css";
import QuizForm from "../src/components/QuizForm.jsx";
import { PREFERENCES, skillRoute, CHECKLIST } from "../src/routes.js";
import { pilotEnabled } from "../src/pilot.js";
import { STEPS, TIME_BUDGETS, chooseCapability, restoreProfile } from "../src/quizOptions.js";

const interests = {
  sports: "Basketball", gaming: "Gaming", music: "Music", fitness: "Fitness",
  "personal-finance": "Personal Finance", cooking: "Cooking", travel: "Travel",
  photography: "Photography", movies: "Movies", coding: "Coding", fashion: "Fashion",
  books: "Books", soccer: "Soccer", art: "Art", pets: "Pets", gardening: "Gardening",
  cycling: "Cycling", science: "Science", cars: "Cars", yoga: "Yoga",
  coffee: "Coffee", space: "Space", hiking: "Hiking", design: "Design",
};

const base = restoreProfile({ assessmentVersion: 2, level: "beginner", interest: "fitness" });
const initial = pilotEnabled ? chooseCapability(base, "page") : { ...base, interest: "fitness" };

export default function Preview() {
  const [profile, setProfile] = useState(initial);
  const [route, setRoute] = useState(location.hash.slice(1));
  useEffect(() => {
    const sync = () => {
      if (location.hash === "#/") location.assign("/");
      else setRoute(location.hash.slice(1));
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [route]);
  const skillIndex = Array.from({length: STEPS}, (_, i) => skillRoute(i)).indexOf(route);
  const next = skillIndex === STEPS - 1 ? PREFERENCES : skillRoute(skillIndex + 1);
  return (
    <main className="preview">
      <a href="/" className="preview-logo"><img src="/assets/landing/knove-wordmark.png" alt="Knove home" /></a>
      {route === "/done" && profile.timeBudget ? (
        <section className="wrap skill-question">
          <h1>{interests[profile.interest]}{!pilotEnabled && " · " + TIME_BUDGETS[profile.timeBudget]}</h1>
          <p>This preview ends here. Start the quiz to get an idea from the current project library.</p>
          <a href={"#" + PREFERENCES}>Edit answers</a> · <a href={"/#" + CHECKLIST}>Start the quiz</a>
        </section>
      ) : <QuizForm interests={interests} profile={profile} onChange={setProfile}
        skillIndex={skillIndex < 0 ? undefined : skillIndex}
        onContinue={() => { location.hash = next; }}
        onStartOver={() => { setProfile(restoreProfile()); location.hash = CHECKLIST; }}
        onSubmit={event => { event.preventDefault(); location.hash = "/done"; }} />}
    </main>
  );
}

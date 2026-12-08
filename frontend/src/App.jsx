import { useEffect, useRef, useState } from "react";
import MyProfile from "./components/MyProfile.jsx";
import ProjectBrief from "./components/ProjectBrief.jsx";
import QuizForm from "./components/QuizForm.jsx";
import QuizPathPicker from "./components/QuizPathPicker.jsx";
import SaveProject from "./components/SaveProject.jsx";
import { SKILLS } from "./quizOptions.js";
import { CHOOSE_PATH, IDEA_STEP, PREFERENCES_STEP, PROFILE, quizRoute, resolveScreen } from "./routes.js";
import { requestRecommendation } from "./services/recommendationApi.js";

const STORAGE_KEY = "knove.quiz.v1";
const STAGES = ["Skills", "Interests", "Project idea"];
const EMPTY_SESSION = {
  profile: { skills: {}, framework: "", challengePreference: "", interest: "", timeBudget: "" },
  recommendation: null,
  recommendationProfile: null,
  recommendationSaved: false,
  recentIdeas: [],
  quizRoute: CHOOSE_PATH,
};

function restoreProfile({ skills, framework = "", challengePreference = "", interest, timeBudget }) {
  return { skills, framework, challengePreference, interest, timeBudget };
}

function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (saved?.profile?.skills) {
      return {
        profile: restoreProfile(saved.profile),
        recommendation: saved.recommendation,
        recommendationProfile: saved.recommendation ? restoreProfile(saved.recommendationProfile ?? saved.profile) : null,
        recommendationSaved: saved.recommendationSaved === true,
        recentIdeas: Array.isArray(saved.recentIdeas) ? saved.recentIdeas.slice(0, 3) : [],
        quizRoute: saved.quizRoute ?? quizRoute(saved.path, saved.recommendation?.brief ? IDEA_STEP : saved.step),
      };
    }
  } catch {
    // Browser storage can be unavailable.
  }
  return EMPTY_SESSION;
}

function readRoute() {
  return window.location.hash.slice(1);
}

function answersMatch(profile, previous) {
  return profile.framework === previous.framework && profile.challengePreference === previous.challengePreference
    && profile.interest === previous.interest && profile.timeBudget === previous.timeBudget
    && SKILLS.every(({ id }) => profile.skills[id] === previous.skills[id]);
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const [route, setRoute] = useState(readRoute);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(null);
  const main = useRef(null);
  const restartDialog = useRef(null);
  const screen = resolveScreen(route, session);
  const { path, step, profile: inProfile, projectId, route: currentRoute } = screen;
  const isLanding = currentRoute === CHOOSE_PATH;
  const previousRoute = useRef(currentRoute);
  const finderRoute = inProfile ? resolveScreen("", session).route : currentRoute;
  const ideaHref = session.recommendation && `#${quizRoute(path, IDEA_STEP)}`;
  const previousIdea = Boolean(ideaHref) && !answersMatch(session.profile, session.recommendationProfile);
  const stage = step === IDEA_STEP ? 2 : step === PREFERENCES_STEP ? 1 : 0;
  const progress = (
    <ol className="wrap flow-progress" aria-label="Quiz progress" role="list">
      {STAGES.map((label, index) => (
        <li key={label} aria-current={index === stage ? "step" : undefined} data-complete={index < stage || undefined}>
          <span className="step-number" aria-hidden="true">{index + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );

  useEffect(() => {
    function syncRoute() {
      setRoute(readRoute());
    }
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  useEffect(() => {
    if (route !== currentRoute && readRoute() === route) {
      window.history.replaceState(window.history.state, "", `#${currentRoute}`);
      setRoute(currentRoute);
    }
  }, [route, currentRoute]);

  useEffect(() => {
    if (!inProfile) {
      setSession(current => current.quizRoute === currentRoute ? current : { ...current, quizRoute: currentRoute });
    }
    setError("");
    if (previousRoute.current !== currentRoute) {
      previousRoute.current = currentRoute;
      restartDialog.current.close();
      main.current.querySelector("h1")?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    return () => pending.current?.abort();
  }, [currentRoute, inProfile]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Keep the quiz usable for guests whose browser blocks storage.
    }
  }, [session]);

  function navigate(nextRoute) {
    window.location.hash = nextRoute;
    setRoute(nextRoute);
  }

  function goHome(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(CHOOSE_PATH);
  }

  function restartQuiz() {
    restartDialog.current.close();
    pending.current?.abort();
    setSession(EMPTY_SESSION);
    navigate(CHOOSE_PATH);
  }

  function startOver() {
    if (session.recommendation && !session.recommendationSaved) restartDialog.current.showModal();
    else restartQuiz();
  }

  function markRecommendationSaved(recommendation) {
    setSession(current => current.recommendation === recommendation
      ? { ...current, recommendationSaved: true }
      : current);
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;

    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError("");
    const profile = session.profile;
    const previousBrief = session.recommendation?.brief;
    const recentIdeas = previousBrief
      ? [`${previousBrief.title}\n${previousBrief.firstVersion}`, ...session.recentIdeas].slice(0, 3)
      : session.recentIdeas;

    try {
      const recommendation = await requestRecommendation(profile, controller.signal, recentIdeas);
      if (controller.signal.aborted || readRoute() !== currentRoute) return;
      const nextRoute = quizRoute(path, IDEA_STEP);
      setSession(current => ({
        ...current,
        recommendation,
        recommendationProfile: profile,
        recommendationSaved: false,
        recentIdeas,
        quizRoute: nextRoute,
      }));
      navigate(nextRoute);
    } catch (error) {
      if (!controller.signal.aborted && readRoute() === currentRoute) setError(error.message);
    } finally {
      pending.current = null;
      setSubmitting(false);
    }
  }

  return (
    <>
      <a className="skip-link" href="#main" onClick={event => {
        event.preventDefault();
        main.current.focus();
      }}>Skip to content</a>
      <header className="app-heading">
        <div className="wrap app-heading-inner">
          <a className="wordmark" href={`#${CHOOSE_PATH}`} onClick={goHome} aria-label="Knove home">
            Kno<span>ve</span>
          </a>
          <nav className="app-nav" aria-label="Main navigation">
            <a className="nav-button" href={`#${finderRoute}`} aria-current={inProfile ? undefined : "page"}>Project finder</a>
            <a className="nav-button" href={`#${PROFILE}`} aria-current={inProfile ? (projectId ? "location" : "page") : undefined}>My profile</a>
          </nav>
        </div>
      </header>
      <main id="main" className={isLanding ? "flow-main landing" : "flow-main"} ref={main} tabIndex={-1}>
        {!inProfile && progress}
        {inProfile ? (
          <MyProfile projectId={projectId} />
        ) : step === IDEA_STEP ? (
          <ProjectBrief
            recommendation={session.recommendation}
            previous={previousIdea}
          >
            <SaveProject
              recommendation={session.recommendation}
              saved={session.recommendationSaved}
              onSaved={markRecommendationSaved}
              onStartOver={startOver}
              editHref={`#${quizRoute(path, PREFERENCES_STEP)}`}
            />
          </ProjectBrief>
        ) : !path ? (
          <QuizPathPicker onChoose={nextPath => navigate(quizRoute(nextPath, 0))} />
        ) : (
          <QuizForm
            profile={session.profile}
            path={path}
            step={step}
            ideaHref={ideaHref}
            previousIdea={previousIdea}
            onChange={profile => {
              setSession(current => ({ ...current, profile }));
              setError("");
            }}
            onStepChange={nextStep => navigate(quizRoute(path, nextStep))}
            onStartOver={startOver}
            onSubmit={submit}
            submitting={submitting}
            error={error}
          />
        )}
      </main>
      <dialog ref={restartDialog} aria-labelledby="restart-title" aria-describedby="restart-description">
        <h2 id="restart-title">Discard this project idea?</h2>
        <p id="restart-description">Starting over will clear this idea and your quiz answers from this tab.</p>
        <form className="quiz-actions restart-actions" method="dialog">
          <button className="btn btn--secondary" type="submit">Keep my idea</button>
          <button className="btn btn--primary" type="button" onClick={restartQuiz}>Start over</button>
        </form>
      </dialog>
    </>
  );
}

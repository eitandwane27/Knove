import RestartDialog from "./components/RestartDialog.jsx";
import { useAccount } from "./Account.jsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toCssTiming, useMotionTokens } from "@animate-ui/react/utils/motion";
import { animate } from "motion";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useMotionAllowed } from "./landingMotion.js";
import { SceneSwitch, useProjectScene } from "./components/LandingScene.jsx";
import LandingHero from "./components/LandingHero.jsx";
import { CodingBot } from "./components/HeroArt.jsx";
import "./ideaReveal.css";
import { Wordmark, useIntro } from "./components/LandingIntro.jsx";
import MyProfile from "./components/MyProfile.jsx";
import ProjectBrief from "./components/ProjectBrief.jsx";
import QuizForm from "./components/QuizForm.jsx";
import SaveProject from "./components/SaveProject.jsx";
import AccountNav from "./components/AccountNav.jsx";
import { STEPS, canRequestIdea } from "./quizOptions.js";
import { pilotEnabled } from "./pilot.js";
import { answersMatch, historyFor, projectReceipt, rememberResult, restoreSession } from "./quizSession.js";
import { HOME, IDEA, PREFERENCES, PROFILE, resolveScreen, skillRoute } from "./routes.js";
import { requestRecommendation } from "./services/recommendationApi.js";
import { restoreProject, unsaveProject } from "./services/projectsApi.js";

const STORAGE_KEY = "knove.quiz.v1";
function readSession() {
  try {
    return restoreSession(JSON.parse(sessionStorage.getItem(STORAGE_KEY)));
  } catch {
    return restoreSession();
  }
}

function readRoute() {
  return window.location.hash.slice(1);
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const { user, clerk, ready, notifyProjectSaved, notifyProjectUnsaved, undoSave, dismissToast } = useAccount();
  const [libraryVersion, setLibraryVersion] = useState(0);
  const saved = session.recommendationSaved && !!user && session.savedBy === user.id;
  const [route, setRoute] = useState(readRoute);
  const [submitting, setSubmitting] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const reveal = useRef(null);
  const [error, setError] = useState(null);
  const noMatches = ["EXHAUSTED", "NO_FIT"].includes(error?.code);
  const errorMessage = pilotEnabled && error?.code === "EXHAUSTED"
    ? "You’ve seen every match for these answers. Try another interest."
    : error?.message;
  const pending = useRef(null);
  const main = useRef(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const screen = resolveScreen(route, session);
  const { profile: inProfile, projectId, route: currentRoute } = screen;
  const isProfile = Boolean(inProfile);
  const previousProfile = useRef(isProfile);
  const [scene, chooseScene] = useProjectScene();
  const isLanding = currentRoute === HOME;
  const { phase, logo } = useIntro(isLanding);
  const homeExit = useRef(null);
  const [homeOpening, setHomeOpening] = useState(0);
  const landingScroll = useRef(null);
  const motionAllowed = useMotionAllowed();
  useEffect(() => {
    if (!motionAllowed) setRevealing(false);
  }, [motionAllowed]);
  const { transition, shift, spring } = useMotionTokens();
  useLayoutEffect(() => {
    const changed = previousProfile.current !== isProfile;
    previousProfile.current = isProfile;
    if (!changed || !motionAllowed || (isLanding && homeOpening)) return;
    const { duration, easing } = toCssTiming(transition.panelIn);
    const arrival = main.current.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration, easing });
    return () => arrival.cancel();
  }, [isProfile, motionAllowed, homeOpening, isLanding, transition.panelIn]);
  useLayoutEffect(() => {
    if (!isLanding) setHomeOpening(0);
    return () => {
      homeExit.current?.cancel();
      homeExit.current = null;
    };
  }, [currentRoute]);
  const smoothLanding = isLanding && motionAllowed && (phase === "done" || phase === "skip");
  useEffect(() => {
    if (!smoothLanding) return;
    const lenis = new Lenis({ autoRaf: true, duration: 1.2 });
    landingScroll.current = lenis;
    return () => {
      lenis.destroy();
      landingScroll.current = null;
    };
  }, [smoothLanding]);
  const previousRoute = useRef(null);
  const dashboardPosition = useRef(null);
  const finderRoute = inProfile ? resolveScreen("", session).route : currentRoute;
  const ideaHref = session.recommendation && `#${IDEA}`;
  const previousIdea = Boolean(ideaHref) && !answersMatch(session.profile, session.recommendationProfile);
  const remindToSave = pilotEnabled && previousIdea && !saved;
  const canRegenerate = canRequestIdea(session.profile);
  useEffect(() => {
    function syncRoute() {
      const next = readRoute();
      if (previousRoute.current === PROFILE && next.startsWith(PROFILE + "/projects/")) {
        dashboardPosition.current = window.scrollY;
      }
      setRoute(next);
    }
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  useLayoutEffect(() => {
    const from = previousRoute.current;
    previousRoute.current = currentRoute;
    if (from === currentRoute && currentRoute !== IDEA) return;
    const returning = currentRoute === PROFILE && from?.startsWith(PROFILE + "/projects/");
    const link = returning && dashboardPosition.current !== null
      ? Array.from(main.current.querySelectorAll(".focus-dashboard a")).find(a => a.hash === "#" + from)
      : null;
    const target = link ?? main.current.querySelector("h1:not([inert] h1)");
    target?.focus({ preventScroll: true });
    window.scrollTo({ top: link ? dashboardPosition.current : 0, behavior: "instant" });
    if (!projectId) dashboardPosition.current = null;
  }, [currentRoute, projectId, session.recommendation]);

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
    setError(null);
    setConfirmRestart(false);
    return () => pending.current?.abort();
  }, [currentRoute, inProfile, session.recommendation]);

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
    if (homeExit.current) return;
    const returning = motionAllowed && (phase === "skip" || phase === "done");
    if (returning) {
      animate(logo.current.querySelector("[data-character]"),
        { rotate: [-10, 0], scale: [0.87, 1] }, spring.pop);
    }
    if (isLanding) {
      if (returning && window.scrollY === 0) setHomeOpening(count => count + 1);
      if (landingScroll.current) landingScroll.current.scrollTo(0);
      else window.scrollTo(0, 0);
      return;
    }
    if (!returning) return navigate(HOME);
    const { duration, easing } = toCssTiming(transition.panelOut);
    const exit = main.current.animate([
      { opacity: 1, transform: "translateX(0)" },
      { opacity: 0, transform: `translateX(${shift.step}px)` },
    ], { duration, easing, fill: "forwards" });
    homeExit.current = exit;
    exit.onfinish = () => {
      if (homeExit.current !== exit || readRoute() !== currentRoute) return;
      setHomeOpening(1);
      navigate(HOME);
    };
  }

  function restartQuiz() {
    setConfirmRestart(false);
    pending.current?.abort();
    setSession(restoreSession());
    navigate(HOME);
  }

  function startOver() {
    if (session.recommendation && !saved) setConfirmRestart(true);
    else restartQuiz();
  }

  async function removeSave(receipt, owner, progress) {
    const active = clerk.session;
    if (active?.user.id !== owner) throw new Error("Sign in again to unsave this project.");
    const { undoId } = await unsaveProject(receipt, active, progress);
    const recommendation = session.savedBy === owner && session.receipt?.id === receipt.id &&
      session.receipt.savedAt === receipt.savedAt ? session.recommendation : null;
    setSession(current => current.savedBy === owner && current.receipt?.id === receipt.id &&
      current.receipt.savedAt === receipt.savedAt
      ? { ...current, recommendationSaved: false, savedBy: null, receipt: null }
      : current);
    if (!progress) setLibraryVersion(version => version + 1);
    notifyProjectUnsaved(undoId && (async () => {
      if (clerk.session?.user.id !== owner) throw new Error("Sign in again to restore this project.");
      const { project } = await restoreProject(receipt.id, undoId, clerk.session);
      setSession(current => recommendation && current.recommendation === recommendation && !current.recommendationSaved
        ? { ...current, recommendationSaved: true, savedBy: owner, receipt: projectReceipt(project) }
        : current);
      setLibraryVersion(version => version + 1);
    }));
  }

  function markRecommendationSaved(recommendation, savedBy, { project, created }) {
    const receipt = projectReceipt(project);
    setLibraryVersion(version => version + 1);
    notifyProjectSaved(created ? () => removeSave(receipt, savedBy) : null, created === false);
    setSession(current => current.recommendation === recommendation
      ? { ...current, recommendationSaved: true, savedBy, receipt }
      : current);
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current || revealing || noMatches || !canRegenerate) return;
    if (!ready || (user && !clerk?.session)) {
      setError(new Error("Still checking your sign-in. Try again in a moment."));
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setSubmitting(true);
    setError(null);
    const profile = session.profile;
    const { recentIdeas, seen, usedFormats } = historyFor(session);

    try {
      // Mount the cover before measuring its entrance, even for instant results.
      if (motionAllowed) flushSync(() => setRevealing(true));
      const entrance = reveal.current?.getAnimations() ?? [];
      const [recommendation] = await Promise.all([
        requestRecommendation(profile, controller.signal, recentIdeas, seen, usedFormats, clerk?.session),
        Promise.allSettled(entrance.map(animation => animation.finished)),
      ]);
      if (controller.signal.aborted || readRoute() !== currentRoute) {
        setRevealing(false);
        return;
      }
      setSession(current => current.profile === profile ? rememberResult(current, recommendation, recentIdeas) : current);
      navigate(IDEA);
    } catch (error) {
      setRevealing(false);
      if (!controller.signal.aborted && readRoute() === currentRoute) setError(error);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        if (controller.signal.aborted) setRevealing(false);
        setSubmitting(false);
      }
    }
  }

  return (
    <>
      {revealing && motionAllowed && (
        <div ref={reveal} className="idea-reveal" data-ready={!submitting} aria-hidden="true" onAnimationEnd={event => {
          if (event.animationName === "idea-exit") setRevealing(false);
        }}>
          <div className="idea-float"><CodingBot reveal /></div>
        </div>
      )}
      <a className="skip-link" href="#main" onClick={event => {
        event.preventDefault();
        main.current.focus();
      }}>Skip to content</a>
      <header className="app-heading" data-intro={phase}>
        <div className="app-heading-inner">
          <a className="wordmark" href={`#${HOME}`} onClick={goHome} aria-label="Knove home">
            <Wordmark ref={logo} />
          </a>
          <nav className="app-nav" aria-label="Main navigation">
            <SceneSwitch scene={scene} onChange={chooseScene} hidden={!isLanding} />
            <AccountNav current={inProfile ? (projectId ? "location" : "page") : undefined} />
          </nav>
        </div>
      </header>
      <main id="main" className={isLanding ? "flow-main landing" : "flow-main"} ref={main} tabIndex={-1}>
        {inProfile ? (
          <MyProfile key={user?.id} libraryVersion={libraryVersion} projectId={projectId} finderRoute={finderRoute}
            onProgress={project => {
              const receipt = projectReceipt(project);
              if (session.savedBy !== user.id || session.receipt?.id !== receipt.id ||
                  session.receipt.savedAt !== receipt.savedAt) return;
              if (!receipt.quick) dismissToast();
              setSession(current => current.receipt === session.receipt ? { ...current, receipt } : current);
            }}
            onRemove={({ _id, savedAt, status, completedStepKeys }) => {
              dismissToast();
              return removeSave({ id: _id, savedAt }, user.id, { status, completedStepKeys });
            }} />
        ) : currentRoute === IDEA ? (
          <ProjectBrief
            key={session.recommendation.brief.title}
            profile={session.recommendationProfile}
            recommendation={session.recommendation}
            previous={previousIdea}
          >
            <SaveProject
              remindToSave={remindToSave}
              onAnother={canRegenerate && !noMatches ? submit : undefined}
              generating={submitting}
              generationError={errorMessage}
              recommendation={session.recommendation}
              saved={saved}
              onSaved={markRecommendationSaved}
              onUnsave={saved && session.receipt?.quick ? () => undoSave(() => removeSave(session.receipt, user.id)) : undefined}
              onStartOver={startOver}
              editHref={`#${PREFERENCES}`}
              incomplete={!canRegenerate}
              noMatches={noMatches}
            />
          </ProjectBrief>
        ) : isLanding ? (
          <LandingHero scene={scene} phase={phase} landingScroll={landingScroll} opening={homeOpening} />
        ) : (
          <QuizForm
            fromLanding={session.quizRoute === HOME}
            remindToSave={remindToSave}
            profile={session.profile}
            skillIndex={screen.skillIndex}
            ideaHref={ideaHref}
            previousIdea={previousIdea}
            onChange={profile => {
              pending.current?.abort();
              setSession(current => ({ ...current, profile }));
              setError(null);
            }}
            onContinue={() => navigate(screen.skillIndex === STEPS - 1 ? PREFERENCES : skillRoute(screen.skillIndex + 1))}
            onStartOver={startOver}
            onSubmit={submit}
            submitting={submitting}
            error={errorMessage}
            noMatches={noMatches}
          />
        )}
      </main>
      {confirmRestart && (
        <RestartDialog onDismiss={() => setConfirmRestart(false)} onRestart={restartQuiz} />
      )}
    </>
  );
}

import { LEVELS, SKILLS } from "./quizOptions.js";

export const CHOOSE_PATH = "/choose-path";
export const PROFILE = "/profile";
export const PREFERENCES_STEP = SKILLS.length;
export const RECAP_STEP = PREFERENCES_STEP + 1;
export const IDEA_STEP = RECAP_STEP + 1;

const STEPS = { recap: RECAP_STEP, interests: PREFERENCES_STEP, idea: IDEA_STEP };

export function quizRoute(path, step) {
  if (!path) return CHOOSE_PATH;
  const section = Object.keys(STEPS).find(name => STEPS[name] === step);
  if (section) return `/quiz/${path}/${section}`;
  return path === "guided" ? `/quiz/guided/${step + 1}` : "/quiz/checklist";
}

function readQuizRoute(route, { profile, recommendation }) {
  if (route === CHOOSE_PATH) return { route };
  const match = /^\/quiz\/(checklist|guided)(?:\/(recap|interests|idea|[1-6]))?$/.exec(route);
  if (!match) return null;

  const [, path, section] = match;
  const step = Object.hasOwn(STEPS, section) ? STEPS[section] : path === "guided" ? Number(section) - 1 : 0;
  if (quizRoute(path, step) !== route) return null;

  const requiredSkills = path === "guided" ? step : step >= PREFERENCES_STEP ? SKILLS.length : 0;
  if (!SKILLS.slice(0, requiredSkills).every(({ id }) => Object.hasOwn(LEVELS, profile.skills[id]))) return null;
  if (step === IDEA_STEP && !recommendation?.brief) return null;

  return { route, path, step };
}

export function resolveScreen(route, session) {
  if (route === PROFILE) return { route, profile: true };
  const project = /^\/profile\/projects\/([^/]+)$/.exec(route);
  if (project) {
    try {
      return { route, profile: true, projectId: decodeURIComponent(project[1]) };
    } catch {
      return { route: PROFILE, profile: true };
    }
  }

  return readQuizRoute(route, session)
    ?? readQuizRoute(session.quizRoute, session)
    ?? { route: CHOOSE_PATH };
}

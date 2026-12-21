import { STEPS, firstMissingStep } from "./quizOptions.js";

export const HOME = "/";
export const CHECKLIST = "/quiz/checklist";
export const PREFERENCES = "/quiz/interests";
export const TIME = "/quiz/time";
export const IDEA = "/quiz/idea";
export const PROFILE = "/profile";

export function skillRoute(index) {
  return index === 0 ? CHECKLIST : CHECKLIST + "/" + (index + 1);
}

function quizScreen(route, { profile, recommendation }) {
  // Keep links from the original two quiz paths usable.
  if (route === HOME) return { route: HOME };
  const section = route?.replace(/^\/quiz\/(guided|checklist)\//, "/quiz/");
  if (section === IDEA && recommendation?.brief) return { route: IDEA };

  const requested = Array.from({ length: STEPS }, (_, i) => skillRoute(i)).indexOf(route);
  const missing = firstMissingStep(profile);
  if (section === PREFERENCES || section === TIME) {
    if (missing === -1) return { route: PREFERENCES };
    return { route: skillRoute(missing), skillIndex: missing };
  }
  if (route === "/choose-path" || section?.startsWith("/quiz/")) {
    const index = requested < 0 ? Math.max(0, missing) : requested;
    const skillIndex = missing === -1 ? index : Math.min(index, missing);
    return { route: skillRoute(skillIndex), skillIndex };
  }
  return null;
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

  return quizScreen(route, session)
    ?? quizScreen(session.quizRoute, session)
    ?? { route: HOME };
}

import { BRANCHES, capabilityFor, INTERESTS, PILOT_INTERESTS, restoreProfile } from "./quizOptions.js";
import { pilotEnabled } from "./pilot.js";
import { CHECKLIST, HOME, IDEA } from "./routes.js";
import { rememberDirection } from "./services/recommendationApi.js";

// Remember all curated ideas across interests and levels, plus recent originals.
const pilotHistoryLimit = 200 + 32;
const slots = new Set(["spotlight", "contrast", "story", "prediction", "experiment", "challenge"]);
const inspired = new Set(Object.keys(INTERESTS).map(id => "inspired-" + id));

const pilotOriginals = new Set(Object.keys(PILOT_INTERESTS).map(id => "inspired-" + id));
const layouts = ["gym", "schedule", "budget", "bills"];
const approved = new Map([
  ["guided", layouts], ["page", layouts], ["click", ["alternatives", "subscriptions"]],
  ["update", ["sets", "barbell", "membership", "savings", "split", "allowance"]],
]);

function pilotSlot(pair) {
  return pilotOriginals.has(pair?.conceptId) && typeof pair.directionId === "string"
    && /^(visual|interactive)-[123]$/.test(pair.directionId);
}

function pilotPair(pair) {
  const expanded = /^beginner-(?:fitness|personal-finance)-(guided|page|click|update)-(?:0[1-9]|1\d|20)$/.exec(pair?.conceptId);
  if (expanded) return expanded[1] === pair.directionId;
  if (/^beginner-(fitness|personal-finance)-(0[1-9]|[1-3]\d|40)$/.test(pair?.conceptId)) {
    const index = Number(pair.conceptId.slice(-2)) - 1;
    return pair.conceptId.includes(index % 10 < 5 ? "fitness" : "personal-finance") &&
      pair.directionId === ["guided", "page", "click", "update"][Math.floor(index / 10)];
  }
  if (/^creative-(fitness|personal-finance)(?:-(?:page|click|update))?$/.test(pair?.conceptId) && typeof pair.directionId === "string"
      && /^[\p{L}\p{N}-]{1,40}$/u.test(pair.directionId)) return true;
  return pilotSlot(pair) || approved.get(pair?.directionId)?.includes(pair.conceptId);
}

function usedSlots(pairs, pilot = false) {
  const results = new Map();
  for (const pair of pairs) {
    if (pilot ? pilotSlot(pair) : inspired.has(pair?.conceptId) && slots.has(pair.directionId)) {
      const { conceptId, directionId } = pair;
      results.set(conceptId + "/" + directionId, { conceptId, directionId });
    }
  }
  return [...results.values()];
}

function recentList(ideas) {
  return Array.isArray(ideas) ? [...new Set(ideas.filter(i => typeof i === "string" && i.trim()))].slice(0, 12) : [];
}

export function restoreSession(saved, pilot = pilotEnabled) {
  const profile = restoreProfile(saved?.profile ?? {}, pilot);
  const result = saved?.recommendation;
  const recommendation = typeof result?.brief?.title === "string" && typeof result.brief.firstVersion === "string"
    ? result : null;
  const history = pilot && saved?.pilotVersion !== 1 ? null : saved;
  const seen = Array.isArray(history?.seen) ? history.seen.filter(p => pilot ? pilotPair(p) :
    typeof p?.conceptId === "string" && typeof p.directionId === "string").slice(0, pilot ? pilotHistoryLimit : 32)
    .map(({ conceptId, directionId }) => ({ conceptId, directionId })) : [];
  const used = Array.isArray(history?.usedFormats) ? history.usedFormats : [];
  const adaptive = saved?.profile?.assessmentVersion === 2;
  const lastRoute = typeof saved?.quizRoute === "string" ? saved.quizRoute : null;
  return {
    profile,
    recommendation,
    recommendationProfile: recommendation ? saved.recommendationProfile ?? saved.profile : null,
    recommendationSaved: Boolean(recommendation && saved.recommendationSaved === true),
    savedBy: recommendation && typeof saved.savedBy === "string" ? saved.savedBy : null,
    ...(pilot ? {
      pilotVersion: 1,
      recentByInterest: Object.fromEntries(Object.keys(PILOT_INTERESTS).map(id =>
        [id, recentList(history?.recentByInterest?.[id])])),
    } : {
      recentIdeas: Array.isArray(saved?.recentIdeas) ? saved.recentIdeas.filter(i => typeof i === "string").slice(0,3) : [],
    }),
    seen,
    usedFormats: usedSlots([...used, ...seen, history && recommendation], pilot),
    quizRoute: adaptive && lastRoute ? lastRoute : recommendation ? IDEA : saved?.profile ? CHECKLIST : HOME,
  };
}

export function answersMatch(profile, previous, pilot = pilotEnabled) {
  if (previous?.assessmentVersion !== 2 || !profile.level || profile.level !== previous.level) return false;
  if (pilot && profile.level === "beginner") {
    const row = capabilityFor(profile.skills);
    return Boolean(row) && row === capabilityFor(previous.skills) && profile.interest === previous.interest;
  }
  return (profile.level === "beginner" || profile.framework === previous.framework)
    && profile.interest === previous.interest && profile.timeBudget === previous.timeBudget
    && BRANCHES[profile.level].every(({ id }) => profile.skills[id] === previous.skills?.[id]);
}

function ideaText({ brief }) {
  return brief.title + "\n" + brief.firstVersion;
}

export function historyFor(session) {
  const { seen, usedFormats, recommendation, recentIdeas, recentByInterest, profile } = session;
  if (session.pilotVersion === 1) {
    return { seen, usedFormats, recentIdeas: recentByInterest[profile.interest] ?? [] };
  }
  return { seen, usedFormats, recentIdeas: recommendation
    ? [ideaText(recommendation), ...recentIdeas].slice(0, 3) : recentIdeas };
}

export function rememberResult(session, recommendation, recentIdeas) {
  const pilot = session.pilotVersion === 1;
  const { interest } = session.profile;
  return {
    ...session, recommendation, recommendationProfile: session.profile, recommendationSaved: false,
    seen: rememberDirection(session.seen, recommendation, pilot ? pilotHistoryLimit : 32),
    usedFormats: usedSlots([...session.usedFormats, recommendation], pilot),
    ...(pilot ? { recentByInterest: {
      ...session.recentByInterest,
      [interest]: recentList([[ideaText(recommendation), recommendation.brief.realLifeExample,
        recommendation.brief.demoTarget, recommendation.brief.portfolioProof].filter(Boolean).join("\n"), ...recentIdeas]),
    } } : { recentIdeas }),
    quizRoute: IDEA,
  };
}

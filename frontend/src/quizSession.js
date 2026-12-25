import { BRANCHES, capabilityFor, INTERESTS, PILOT_INTERESTS, restoreProfile } from "./quizOptions.js";
import { pilotEnabled } from "./pilot.js";
import { CHECKLIST, HOME, IDEA } from "./routes.js";
import { rememberDirection } from "./services/recommendationApi.js";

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

// Keep the version-one flat tab format. Partition by exact parsed interest so a
// long session in one topic cannot evict a different topic's curated history.
function pairInterest({ conceptId, directionId } = {}) {
  if (typeof conceptId !== "string" || typeof directionId !== "string") return;
  const row = /^beginner-(.+)-(guided|page|click|update)-(?:0[1-9]|[1-9]\d{1,5})$/.exec(conceptId);
  if (row && row[2] === directionId) return row[1];
  const old = /^beginner-(fitness|personal-finance)-(0[1-9]|[1-3]\d|40)$/.exec(conceptId);
  if (old) {
    const index = Number(old[2]) - 1;
    if (old[1] === (index % 10 < 5 ? "fitness" : "personal-finance") &&
        directionId === ["guided", "page", "click", "update"][Math.floor(index / 10)]) return old[1];
  }
  if (conceptId.startsWith("creative-") && /^[\p{L}\p{N}-]{1,40}$/u.test(directionId))
    return conceptId.slice(9).replace(/-(page|click|update)$/, "");
  if (pilotSlot({ conceptId, directionId })) return conceptId.slice(9);
  if (approved.get(directionId)?.includes(conceptId))
    return ["gym", "schedule", "alternatives", "sets", "barbell", "membership"].includes(conceptId)
      ? "fitness" : "personal-finance";
}

function pilotHistory(pairs) {
  const counts = new Map(), seen = new Set(), kept = [];
  for (const pair of pairs) {
    const id = pair && pairInterest(pair);
    if (!id || !Object.hasOwn(PILOT_INTERESTS, id)) continue;
    const { conceptId, directionId } = pair;
    const key = conceptId + "/" + directionId;
    const curated = conceptId.startsWith("beginner-");
    const bucket = id + "/" + (curated ? "curated" : "other");
    const count = counts.get(bucket) ?? 0;
    if (seen.has(key) || count >= (curated ? 100 : 32)) continue;
    kept.push({ conceptId, directionId });
    counts.set(bucket, count + 1);
    seen.add(key);
  }
  return kept;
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

export function projectReceipt(project) {
  return {
    id: project._id, savedAt: project.savedAt,
    quick: project.status === "not-started" && !project.completedStepKeys?.length,
  };
}

export function restoreSession(saved, pilot = pilotEnabled) {
  const profile = restoreProfile(saved?.profile ?? {}, pilot);
  const result = saved?.recommendation;
  const recommendation = typeof result?.brief?.title === "string" && typeof result.brief.firstVersion === "string"
    ? result : null;
  const history = pilot && saved?.pilotVersion !== 1 ? null : saved;
  const pairs = Array.isArray(history?.seen) ? history.seen : [];
  const seen = pilot ? pilotHistory(pairs) : pairs.filter(p =>
    typeof p?.conceptId === "string" && typeof p.directionId === "string").slice(0, 32)
    .map(({ conceptId, directionId }) => ({ conceptId, directionId }));
  const used = Array.isArray(history?.usedFormats) ? history.usedFormats : [];
  const adaptive = saved?.profile?.assessmentVersion === 2;
  const lastRoute = typeof saved?.quizRoute === "string" ? saved.quizRoute : null;
  return {
    profile,
    recommendation,
    recommendationProfile: recommendation ? saved.recommendationProfile ?? saved.profile : null,
    recommendationSaved: Boolean(recommendation && saved.recommendationSaved === true),
    savedBy: recommendation && typeof saved.savedBy === "string" ? saved.savedBy : null,
    receipt: recommendation && saved.recommendationSaved && typeof saved.receipt?.id === "string" &&
      typeof saved.receipt.savedAt === "string" ? { id: saved.receipt.id, savedAt: saved.receipt.savedAt, quick: saved.receipt.quick === true } : null,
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
    const active = pair => pairInterest(pair) === profile.interest;
    return { seen: seen.filter(active), usedFormats: usedFormats.filter(active),
      recentIdeas: recentByInterest[profile.interest] ?? [] };
  }
  return { seen, usedFormats, recentIdeas: recommendation
    ? [ideaText(recommendation), ...recentIdeas].slice(0, 3) : recentIdeas };
}

export function rememberResult(session, recommendation, recentIdeas) {
  const pilot = session.pilotVersion === 1;
  const { interest } = session.profile;
  return {
    ...session, recommendation, recommendationProfile: session.profile, recommendationSaved: false, receipt: null,
    seen: pilot ? pilotHistory([recommendation, ...session.seen]) : rememberDirection(session.seen, recommendation),
    usedFormats: usedSlots([...session.usedFormats, recommendation], pilot),
    ...(pilot ? { recentByInterest: {
      ...session.recentByInterest,
      [interest]: recentList([[ideaText(recommendation), recommendation.brief.realLifeExample,
        recommendation.brief.demoTarget, recommendation.brief.portfolioProof].filter(Boolean).join("\n"), ...recentIdeas]),
    } } : { recentIdeas }),
    quizRoute: IDEA,
  };
}

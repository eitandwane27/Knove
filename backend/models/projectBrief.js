const FIELD_LIMITS = {
  title: 100,
  whyItFits: 400,
  realLifeExample: 320,
  firstVersion: 500,
  practiceNext: 250,
  stretchFeature: 320,
  firstTask: 180,
  demoTarget: 260,
  portfolioProof: 260,
};

function validateBrief(input) {
  const hasFirstTask = input?.firstTask !== undefined;
  const hasDemoTarget = input?.demoTarget !== undefined;
  if (hasFirstTask !== hasDemoTarget) return null;

  const brief = {};
  for (const [key, limit] of Object.entries(FIELD_LIMITS)) {
    const field = input?.[key];
    if ((key === "realLifeExample" || key === "portfolioProof") && field === undefined) continue;
    if (!hasFirstTask && (key === "firstTask" || key === "demoTarget")) continue;
    const value = typeof field === "string" ? field.trim() : "";
    if (!value || value.length > limit) {
      return null;
    }
    brief[key] = value;
  }
  return brief;
}

function normalizeIdeaText(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function ideaKey(title, firstVersion = "") {
  return { title: normalizeIdeaText(title), firstVersion: normalizeIdeaText(firstVersion) };
}

function recentIdeaIndex(brief, recentKeys) {
  const key = ideaKey(brief.title, brief.firstVersion);
  return recentKeys.findIndex(recent => (
    (key.title && recent.title === key.title) || (key.firstVersion && recent.firstVersion === key.firstVersion)
  ));
}

module.exports = { validateBrief, ideaKey, recentIdeaIndex };

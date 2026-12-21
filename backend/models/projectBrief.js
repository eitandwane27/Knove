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

function checkBrief(input, { generated = false } = {}) {
  // Older saved briefs can omit the scenario and the entire task/demo pair.
  const needsDemo = generated || input?.firstTask !== undefined || input?.demoTarget !== undefined;
  const brief = {};
  for (const [key, limit] of Object.entries(FIELD_LIMITS)) {
    const field = input?.[key];
    if ((key === "portfolioProof" || (!generated && key === "realLifeExample")) && field === undefined) continue;
    if (!needsDemo && (key === "firstTask" || key === "demoTarget")) continue;
    const value = typeof field === "string" ? field.trim() : "";
    if (!value) return { error: key + " must be a nonempty string" };
    if (value.length > limit) return { error: `${key} has ${value.length} characters (max ${limit})` };
    brief[key] = value;
  }
  return { brief };
}

function validateBrief(input) {
  return checkBrief(input).brief ?? null;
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

module.exports = { validateBrief, checkBrief, ideaKey, recentIdeaIndex };

const SKILLS = {
  buildWebPage: "Build a web page",
  addInteractivity: "Respond to user actions",
  manageState: "Keep different parts of a page in sync",
  useApi: "Use an API",
  buildApi: "Build an API",
  saveToDatabase: "Save data in a database",
  addSignIn: "Add sign-in",
};

const EXPERIENCE_LEVELS = ["new", "with-help", "independent"];
const FRAMEWORKS = {
  react: "React",
  nextjs: "Next.js",
  vue: "Vue",
  svelte: "Svelte",
  angular: "Angular",
  other: "the framework you already know",
};
const LEGACY_CHALLENGES = new Map([
  ["beginner", "use-what-i-know"],
  ["intermediate", "learn-one-skill"],
  ["expert", "bigger-challenge"],
]);
const CHALLENGE_PREFERENCES = new Set(LEGACY_CHALLENGES.values());
const INTEREST_TOPICS = { sports: "basketball", gaming: "gaming" };
const TIME_BUDGETS = ["weekend", "few-weeks", "month-or-more"];
const BRANCHES = {
  beginner: ["buildWebPage", "addInteractivity", "updateData"],
  intermediate: ["manageState", "useApi", "buildApi"],
  advanced: ["relatedData", "permissions", "realtime"],
};
const FORMAT_SLOTS = {
  visual: ["spotlight", "contrast", "story"],
  interactive: ["prediction", "experiment", "challenge"],
};
const categories = require("./beginner.generated.json");
const PILOT_TOPICS = Object.fromEntries(Object.values(categories).map(({ meta }) => [meta.interest, meta.label]));
const PILOT_SLOTS = {
  visual: ["visual-1", "visual-2", "visual-3"],
  interactive: ["interactive-1", "interactive-2", "interactive-3"],
};

function parseFormats(pairs, topics, slots) {
  if (!Array.isArray(pairs) || pairs.length > 12) return null;
  const used = new Map();
  for (const pair of pairs) {
    if (typeof pair?.conceptId !== "string" || typeof pair.directionId !== "string") return null;
    const { conceptId, directionId } = pair;
    if (!Object.keys(topics).some(id => conceptId === "inspired-" + id) ||
        !Object.values(slots).flat().includes(directionId)) continue;
    const key = conceptId + "/" + directionId;
    if (used.has(key)) return null;
    used.set(key, { conceptId, directionId });
  }
  return [...used.values()];
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateProfile(input) {
  if (!isObject(input) || !isObject(input.skills)) {
    return { error: "Provide your skill ratings, interest and time budget." };
  }

  const skills = {};
  const adaptive = Object.hasOwn(input, "assessmentVersion") || Object.hasOwn(input, "level");
  const { level } = input;
  if (adaptive && (input.assessmentVersion !== 2 || typeof level !== "string" || !Object.hasOwn(BRANCHES, level)
      || "experienceLevel" in input || "challengePreference" in input || Object.keys(input.skills).length !== 3)) {
    return { error: "Choose a valid level and answer its three questions." };
  }
  const keys = adaptive ? BRANCHES[level] : Object.keys(SKILLS);
  for (const key of keys) {
    const label = SKILLS[key] ?? key;
    if (!EXPERIENCE_LEVELS.includes(input.skills[key])) {
      return { error: `Choose a valid experience level for "${label}".` };
    }
    skills[key] = input.skills[key];
  }

  const { experienceLevel = "beginner", challengePreference = LEGACY_CHALLENGES.get(experienceLevel), framework, interest, timeBudget } = input;
  if (!CHALLENGE_PREFERENCES.has(challengePreference)) {
    return { error: "Choose a valid challenge preference." };
  }
  if (framework !== undefined && (typeof framework !== "string" || (framework !== "none" && !Object.hasOwn(FRAMEWORKS, framework)))) {
    return { error: "Choose the framework you’ve used or select None yet." };
  }
  const pilot = (level === "beginner" || !Object.hasOwn(INTEREST_TOPICS, interest)) && typeof interest === "string" && Object.hasOwn(PILOT_TOPICS, interest);
  if (typeof interest !== "string" || (pilot ? !adaptive || level !== "beginner" : !Object.hasOwn(INTEREST_TOPICS, interest))) {
    return { error: "Choose a valid interest." };
  }
  if (!TIME_BUDGETS.includes(timeBudget)) {
    return { error: "Choose a valid time budget." };
  }

  const recentIdeas = Array.isArray(input.recentIdeas)
    ? input.recentIdeas.slice(0, pilot ? 12 : 3).filter(idea => typeof idea === "string")
      .map(idea => idea.trim().slice(0, 600)).filter(Boolean)
    : [];
  const usedFormats = adaptive ? parseFormats(input.usedFormats === undefined ? [] : input.usedFormats,
    pilot ? PILOT_TOPICS : INTEREST_TOPICS, pilot ? PILOT_SLOTS : FORMAT_SLOTS) : [];
  if (!usedFormats) return { error: "Provide up to twelve distinct used formats." };
  const assessment = adaptive ? { assessmentVersion: 2, level } : { challengePreference };
  const profile = { skills, ...assessment, ...(framework !== undefined && { framework }), interest, timeBudget };
  return { profile, ...(recentIdeas.length && { recentIdeas }), ...(usedFormats.length && { usedFormats }) };
}

module.exports = { SKILLS, FRAMEWORKS, INTEREST_TOPICS, TIME_BUDGETS, BRANCHES, FORMAT_SLOTS, PILOT_TOPICS, PILOT_SLOTS, validateProfile };

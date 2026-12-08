const SKILLS = {
  buildWebPage: "Build a web page",
  useApi: "Use an API",
  buildApi: "Build an API",
  saveToDatabase: "Save data in a database",
  addSignIn: "Add sign-in",
  deployApp: "Deploy an app",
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
// Keep earlier interest IDs so existing quiz sessions still work.
const INTEREST_TOPICS = {
  sports: "sports",
  gaming: "gaming",
  music: "music",
  "movies-tv": "movies and TV",
  "food-drink": "food and drink",
  psychology: "health and fitness",
  travel: "travel",
  "campus-life": "education",
  shopping: "shopping",
  "personal-finance": "personal finance",
  "art-design": "art and design",
  "civic-tech": "community",
  "surprise-me": "surprise-me",
};
const TIME_BUDGETS = ["weekend", "few-weeks", "month-or-more"];

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateProfile(input) {
  if (!isObject(input) || !isObject(input.skills)) {
    return { error: "Provide your skill ratings, challenge preference, interest, and time budget." };
  }

  const skills = {};
  for (const [key, label] of Object.entries(SKILLS)) {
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
  if (typeof interest !== "string" || !Object.hasOwn(INTEREST_TOPICS, interest)) {
    return { error: "Choose a valid interest." };
  }
  if (!TIME_BUDGETS.includes(timeBudget)) {
    return { error: "Choose a valid time budget." };
  }

  const recentIdeas = Array.isArray(input.recentIdeas)
    ? input.recentIdeas.slice(0, 3).filter(idea => typeof idea === "string")
      .map(idea => idea.trim().slice(0, 600)).filter(Boolean)
    : [];
  const profile = { skills, challengePreference, ...(framework !== undefined && { framework }), interest, timeBudget };
  return { profile, ...(recentIdeas.length && { recentIdeas }) };
}

module.exports = { FRAMEWORKS, INTEREST_TOPICS, validateProfile };

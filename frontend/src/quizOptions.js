import beginnerInterests from "./beginner.generated.js";
import { pilotEnabled } from "./pilot.js";

export const STEPS = assessmentSteps();
export const EXPERIENCE = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};
export const DESCRIPTIONS = {
  beginner: "I’m getting started with HTML, CSS or JavaScript.",
  intermediate: "I can build an interactive page, like a form that updates as I type.",
  advanced: "I can build an app that saves and retrieves data through my own server.",
};
export const LEVEL_QUESTION = {
  id: "level",
  question: "How would you describe your web development experience?",
  example: "Choose the most advanced thing you can do on your own.",
};

export const BRANCHES = {
  beginner: [
    { id: "buildWebPage", question: "Have you turned a design into a webpage?",
      example: "A homepage that fits a phone and a laptop." },
    { id: "addInteractivity", question: "Have you made a button do something?",
      example: "Show a hidden clue when someone clicks." },
    { id: "updateData", question: "Have you used JavaScript to display and update information?",
      example: pilotEnabled ? "Mark a set complete and change the count from 1 of 4 to 2 of 4."
        : "Change a team’s score when it earns a point." },
  ],
  intermediate: [
    { id: "manageState", question: "Have you made different parts of a page update together?",
      example: "Add a player and update the roster and remaining budget." },
    { id: "useApi", question: "Have you displayed information from another app using an API?",
      example: "Show game prices from a store." },
    { id: "buildApi", question: "Have you built a server that responds to requests?",
      example: "Return a filtered list of games from your own server." },
  ],
  advanced: [
    { id: "relatedData", question: "Have you designed a database that connects related records?",
      example: "Link players, teams and matches." },
    { id: "permissions", question: "Have you built a system that checks what signed-in users can do?",
      example: "Only organizers can edit results, while fans can view them." },
    { id: "realtime", question: "Have you made updates appear instantly on another device?",
      example: "A scorekeeper changes the score and a fan sees it without refreshing." },
  ],
};

export const BEGINNER_CAPABILITIES = {
  guided: {
    label: "I haven’t built a webpage on my own yet.",
    example: "",
    skills: { buildWebPage: "new", addInteractivity: "new", updateData: "new" },
  },
  page: {
    label: "A webpage using HTML and CSS.",
    example: "Like a personal profile or landing page.",
    skills: { buildWebPage: "independent", addInteractivity: "new", updateData: "new" },
  },
  click: {
    label: "A webpage that responds to clicks using JavaScript.",
    example: "Like a quiz that reveals an answer.",
    skills: { buildWebPage: "independent", addInteractivity: "independent", updateData: "new" },
  },
  update: {
    label: "A webpage that calculates or tracks values using JavaScript.",
    example: "Like a score counter or calculator.",
    skills: { buildWebPage: "independent", addInteractivity: "independent", updateData: "independent" },
  },
};

export function capabilityFor(skills) {
  return Object.keys(BEGINNER_CAPABILITIES).find(row =>
    BRANCHES.beginner.every(({ id }) => skills?.[id] === BEGINNER_CAPABILITIES[row].skills[id])) ?? "";
}

export function chooseCapability(profile, row) {
  if (!valid(BEGINNER_CAPABILITIES, row)) return profile;
  return { ...profile, skills: { ...BEGINNER_CAPABILITIES[row].skills }, timeBudget: "weekend" };
}

export const LEVELS = {
  new: "Haven’t tried yet",
  "with-help": "With help",
  independent: "On my own",
};

export const INTERESTS = { sports: "Basketball", gaming: "Gaming" };
export const PILOT_INTERESTS = Object.fromEntries(beginnerInterests.map(({ interest, label }) => [interest, label]));
export const TIME_BUDGETS = {
  weekend: "One weekend",
  "few-weeks": "A few weeks",
  "month-or-more": "A month or more",
};

export const FRAMEWORKS = {
  none: "No framework preference",
  react: "React",
  nextjs: "Next.js",
  vue: "Vue",
  svelte: "Svelte",
  angular: "Angular",
  other: "Another framework",
};

function valid(options, value) {
  return typeof value === "string" && Object.hasOwn(options, value);
}

export function assessmentSteps(pilot = pilotEnabled) {
  return pilot ? 2 : 4;
}

export function firstMissingStep(profile, pilot = pilotEnabled) {
  if (pilot) {
    if (profile.level !== "beginner") return 0;
    return capabilityFor(profile.skills) ? -1 : 1;
  }
  if (!valid(BRANCHES, profile.level)) return 0;
  const index = BRANCHES[profile.level].findIndex(({ id }) => !valid(LEVELS, profile.skills[id]));
  return index === -1 ? -1 : index + 1;
}

export function canRequestIdea(profile, pilot = pilotEnabled) {
  return Boolean(profile.interest && profile.timeBudget && firstMissingStep(profile, pilot) === -1);
}

export function pageOnly(profile) {
  return profile.level === "beginner" &&
    (profile.skills.buildWebPage !== "independent" || profile.skills.addInteractivity !== "independent");
}

export function answerStep(profile, index, value) {
  if (!index) return profile.level === value ? profile : { ...profile, level: value, skills: {} };
  const { id } = BRANCHES[profile.level][index - 1];
  return { ...profile, skills: { ...profile.skills, [id]: value } };
}

export function restoreProfile(input = {}, pilot = pilotEnabled) {
  const { skills, framework, interest, timeBudget } = input;
  const level = input.assessmentVersion === 2 && valid(BRANCHES,input.level)
    && (!pilot || input.level === "beginner") ? input.level : "";
  const ratings = {};
  for (const { id } of BRANCHES[level] ?? []) {
    if (valid(LEVELS, skills?.[id])) ratings[id] = skills[id];
  }
  return {
    assessmentVersion: 2, level, skills: ratings,
    framework: valid(FRAMEWORKS, framework) ? framework : "none",
    interest: valid(pilot ? PILOT_INTERESTS : INTERESTS, interest) ? interest : "",
    timeBudget: pilot && level === "beginner" ? "weekend" : valid(TIME_BUDGETS, timeBudget) ? timeBudget : "",
  };
}

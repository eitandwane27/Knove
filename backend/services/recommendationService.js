const { setTimeout: delay } = require("node:timers/promises");
const { validateBrief, ideaKey, recentIdeaIndex } = require("../models/projectBrief");
const { FRAMEWORKS } = require("../models/recommendationProfile");
const { generateBrief, RetryableDeepSeekError } = require("./deepseekService");

const MAX_ATTEMPTS = 3;
const MAX_WEEKEND_DEMO_WORDS = 28;
const FRAMEWORK_NAMES = /\b(?:React|Next\.js|Vue|Svelte|Angular)\b/i;
const FRONTEND_SKILLS = ["buildWebPage", "useApi", "deployApp"];

const SCOPE_BY_TIME = {
  weekend: "Deliver one working action on one screen and one demo case. Any API use is read-only.",
  "few-weeks": "Deliver one complete workflow. Handle a failure or empty state the user could hit.",
  "month-or-more": "Finish and polish one complete workflow. Test the main action and a failure case, including keyboard use on a narrow screen.",
};

const SCOPE_BY_CHALLENGE = {
  "use-what-i-know": "Use familiar skills and focus on one essential task.",
  "learn-one-skill": "Use learningSkill for one concrete step in the workflow and show it in the demo. If it is null, practice one small technique using familiar tools.",
  "bigger-challenge": "Choose a workflow with one meaningful rule or tradeoff to handle using familiar tools.",
};

const SKILL_PREREQUISITES = {
  buildApi: ["useApi"],
  saveToDatabase: ["useApi", "buildApi"],
  addSignIn: ["useApi", "buildApi", "saveToDatabase"],
};

function getProjectScope(profile) {
  const { skills, timeBudget, challengePreference } = profile;
  const framework = Object.hasOwn(FRAMEWORKS, profile.framework) ? FRAMEWORKS[profile.framework] : null;
  const beginner = !framework && skills.buildWebPage !== "independent";
  const eligibleSkills = beginner ? ["buildWebPage"]
    : Object.keys(skills).filter(skill => (
      (timeBudget !== "weekend" || ["buildWebPage", "useApi"].includes(skill))
      && (framework || FRONTEND_SKILLS.includes(skill))
      && (SKILL_PREREQUISITES[skill] ?? []).every(prerequisite => skills[prerequisite] === "independent")
    ));
  const coreSkills = eligibleSkills.filter(skill => skills[skill] === "independent");
  const learningSkill = challengePreference === "learn-one-skill"
    ? eligibleSkills.find(skill => skills[skill] === "with-help") ?? eligibleSkills.find(skill => skills[skill] === "new") ?? null
    : null;
  const workflowSkill = learningSkill ?? (framework && timeBudget === "month-or-more"
    && challengePreference === "bigger-challenge" && coreSkills.includes("saveToDatabase") ? "saveToDatabase" : null);
  const requiredSkills = eligibleSkills.filter(skill => (
    skill === "buildWebPage" || skill === workflowSkill || SKILL_PREREQUISITES[workflowSkill]?.includes(skill)
  ));
  const allowedSkills = eligibleSkills.filter(skill => (
    requiredSkills.includes(skill) || (skill === "useApi" && coreSkills.includes(skill))
  ));
  const projectGuidance = framework
    ? `Use ${framework} for the working demo. Adjust the complexity of the workflow to what the learner has built independently.`
    : "Use plain HTML, CSS, and JavaScript. Include one action that updates the page from sample data or input.";
  const guidance = `${projectGuidance} ${SCOPE_BY_TIME[timeBudget]} ${SCOPE_BY_CHALLENGE[challengePreference]}`;
  return { framework, timeBudget, guidance, allowedSkills, requiredSkills, learningSkill, workflowSkill };
}

function fitsScope(brief, skills, scope) {
  if (!Array.isArray(skills)) return false;
  if (scope.timeBudget === "weekend" && brief.demoTarget.split(/\s+/).length > MAX_WEEKEND_DEMO_WORDS) return false;
  if (!scope.framework && (!/\bJavaScript\b/.test(brief.firstVersion)
    || [brief.firstVersion, brief.firstTask, brief.demoTarget].some(text => FRAMEWORK_NAMES.test(text)))) return false;
  if (scope.framework && !brief.firstVersion.toLowerCase().includes(scope.framework.toLowerCase())) return false;

  const declared = new Set(skills);
  return declared.size === skills.length && scope.requiredSkills.every(skill => declared.has(skill))
    && skills.every(skill => scope.allowedSkills.includes(skill));
}

async function recommendProject(profile, recentIdeas) {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(new Error("DEEPSEEK_API_KEY is not configured."), { status: 503 });
  }

  const scope = getProjectScope(profile);
  const recentKeys = (recentIdeas ?? []).map(idea => {
    const [title, ...firstVersion] = idea.split("\n");
    return ideaKey(title, firstVersion.join(" "));
  });
  const signal = AbortSignal.timeout(25_000);
  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      signal.throwIfAborted();
      try {
        const result = await generateBrief(profile, scope, apiKey, signal, recentIdeas);
        const brief = validateBrief(result);
        if (brief?.realLifeExample && brief.firstTask && brief.portfolioProof
          && fitsScope(brief, result.firstVersionSkills, scope) && recentIdeaIndex(brief, recentKeys) === -1) {
          return { source: "deepseek", brief };
        }
      } catch (error) {
        if (attempt === MAX_ATTEMPTS || !(error instanceof RetryableDeepSeekError)) throw error;
        await delay(500 * attempt, undefined, { signal });
      }
    }
  } catch (error) {
    throw signal.reason ?? error;
  }

  throw new Error("DeepSeek returned an incomplete, out-of-scope, or repeated project brief.");
}

module.exports = { recommendProject };

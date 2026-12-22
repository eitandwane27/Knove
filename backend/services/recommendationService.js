const { setTimeout: delay } = require("node:timers/promises");
const {
  checkBrief,
  ideaKey,
  recentIdeaIndex,
} = require("../models/projectBrief");
const { SKILLS, FRAMEWORKS, PILOT_TOPICS } = require("../models/recommendationProfile");
const { selectDirection, selectInspiration } = require("./projectMatcher");
const { adaptiveScope, selectAdaptive } = require("./adaptiveMatcher");
const { adaptiveClaims } = require("./adaptiveClaims");
const { generateBrief, RetryableDeepSeekError } = require("./deepseekService");

const { reviewedResult, presentation } = require("./pilotBrief");
const { selectPilot } = require("./beginnerMatcher");
const { prepareBeginner } = require("./beginnerBrief");
const { similarIdea } = require("./creativeBeginner");

const MAX_ATTEMPTS = 3;
const VISIBLE_WORD_LIMITS = { realLifeExample: 28, firstVersion: 34, firstTask: 20 };
const SKILL_ID = new RegExp("\\b(" + [...Object.keys(SKILLS), "updateData", "relatedData"].join("|") + ")\\b", "i");
const MAX_WEEKEND_DEMO_WORDS = 28;
const FRAMEWORK_NAMES = /\b(?:React|Next\.js|Vue|Svelte|Angular)\b/i;
const WEEKEND_SKILLS = ["buildWebPage", "addInteractivity", "useApi"];

const SCOPE_BY_TIME = {
  weekend:
    "Deliver one working action on one screen and one demo case. Any API use is read-only.",
  "few-weeks":
    "Deliver one complete workflow. Handle a failure or empty state the user could hit.",
  "month-or-more":
    "Finish and polish one complete workflow. Test the main action and a failure case, including keyboard use on a narrow screen.",
};

const SCOPE_BY_CHALLENGE = {
  "use-what-i-know": "Use familiar skills and focus on one essential task.",
  "learn-one-skill":
    "Use learningSkill for one concrete step in the workflow and show it in the demo. If it is null, practice one small technique using familiar tools.",
  "bigger-challenge":
    "Choose a workflow with one meaningful rule or tradeoff to handle using familiar tools.",
};

const SKILL_PREREQUISITES = {
  buildApi: ["useApi"],
  saveToDatabase: ["useApi", "buildApi"],
  addSignIn: ["useApi", "buildApi", "saveToDatabase"],
};

function getProjectScope(profile, direction) {
  if (profile.assessmentVersion === 2) return adaptiveScope(profile, direction);
  const { skills, timeBudget, challengePreference } = profile;
  const framework = Object.hasOwn(FRAMEWORKS, profile.framework)
    ? FRAMEWORKS[profile.framework]
    : null;
  const eligibleSkills = Object.keys(SKILLS).filter(skill => {
    if (skill === "buildWebPage") return true;
    if (skills.buildWebPage !== "independent") return false;
    if (skill !== "addInteractivity" && skills.addInteractivity !== "independent") return false;
    if (timeBudget === "weekend" && !WEEKEND_SKILLS.includes(skill)) return false;
    return (SKILL_PREREQUISITES[skill] ?? []).every(key => skills[key] === "independent");
  });
  const coreSkills = eligibleSkills.filter(
    (skill) => skills[skill] === "independent",
  );
  const learningSkill =
    challengePreference === "learn-one-skill"
      ? (eligibleSkills.find((skill) => skills[skill] === "with-help") ??
        eligibleSkills.find((skill) => skills[skill] === "new") ??
        null)
      : null;
  const workflowSkill =
    learningSkill ??
    (timeBudget === "month-or-more" &&
    challengePreference === "bigger-challenge" &&
    coreSkills.includes("saveToDatabase")
      ? "saveToDatabase"
      : null);
  const requiredSkills = eligibleSkills.filter(
    (skill) =>
      skill === "buildWebPage" ||
      skill === workflowSkill ||
      SKILL_PREREQUISITES[workflowSkill]?.includes(skill),
  );
  const allowedSkills = eligibleSkills.filter(
    (skill) =>
      requiredSkills.includes(skill) ||
      coreSkills.includes(skill),
  );
  if (!allowedSkills.includes("addInteractivity")) {
    const starter = skills.buildWebPage !== "independent";
    const guidance = starter
      ? "Teach one tiny HTML and CSS page from scratch. Assume no tools or prior knowledge. Use one heading, two short lines and a color."
      : "Build one expressive HTML and CSS page. Use spacing, color and type to reveal something meaningful on both phones and laptops.";
    return { framework: null, timeBudget, pageOnly: true, starter, guidance,
      allowedSkills, requiredSkills, learningSkill, workflowSkill };
  }
  const projectGuidance = framework
    ? `Use ${framework} for the working demo. Adjust the complexity of the workflow to what the learner has built independently.`
    : "Use plain HTML, CSS, and JavaScript. Include one action that updates the page from sample data or input.";
  const interaction = coreSkills.includes("addInteractivity")
    ? "Use manageState only for interactions that keep multiple views in sync."
    : "Keep the demo to a single guided interaction. Explain that the learner can follow a short example for the click behavior. Do not assume a working template is available.";
  const guidance = `${projectGuidance} ${interaction} ${SCOPE_BY_TIME[timeBudget]} ${SCOPE_BY_CHALLENGE[challengePreference]}`;
  return {
    framework,
    timeBudget,
    guidance,
    allowedSkills,
    requiredSkills,
    learningSkill,
    workflowSkill,
  };
}

function wordingError(brief) {
  for (const [field, limit] of Object.entries(VISIBLE_WORD_LIMITS)) {
    if (brief[field].split(/\s+/).length > limit) return `${field} must be at most ${limit} words`;
  }
  const leaked = Object.keys(brief).find(field => SKILL_ID.test(brief[field]));
  if (leaked) return leaked + " contains an internal skill ID. Explain the action in plain language";
  return null;
}

function inspirationError(brief, scope) {
  const text = [brief.title, brief.realLifeExample, brief.firstVersion, brief.firstTask, brief.demoTarget].join(" ");
  const seatPicker = /\b(?:seats?|seating)\s+(?:pick|select|book|reserv|chart|map)|\b(?:pick|choose|select)\s+(?:\w+\s+){0,3}seats?\b/i;
  const booking = /\b(?:reserv\w*|book\w*|claim\w*)\s+(?:\w+\s+){0,3}(?:seats?|spots?|slots?)\b/i;
  if (seatPicker.test(text) || booking.test(text)) {
    return "choose a different fan activity without booking or selecting seats or spots";
  }
  if (!scope.allowedSkills.includes("saveToDatabase") && /\b(?:databases?|mongodb|postgresql|firebase|supabase)\b/i.test(text)) {
    return "use local sample data without a database";
  }
  if (!scope.allowedSkills.includes("useApi") && /\b(?:apis?|endpoints?|fetch\w* live)\b/i.test(text)) {
    return "use local sample data without an external service";
  }
  if (!scope.allowedSkills.includes("addSignIn") && /\b(?:sign[ -]?in|log[ -]?in|authenticate|passwords?)\b/i.test(text)) {
    return "keep the demo playable without accounts";
  }
  return null;
}

function scopeError(brief, skills, scope) {
  if (!Array.isArray(skills)) return "firstVersionSkills must be an array";
  const words = brief.demoTarget.split(/\s+/).length;
  if (scope.timeBudget === "weekend" && words > MAX_WEEKEND_DEMO_WORDS) {
    return `demoTarget has ${words} words (max ${MAX_WEEKEND_DEMO_WORDS})`;
  }
  if (scope.pageOnly) {
    if (!/^HTML and CSS\s*—\s*\S/i.test(brief.firstVersion)) return "start firstVersion with HTML and CSS — then describe the layout";
    const scripting = /\b(?:javascript|js|typescript|api|database|server|backend|localstorage|sign[ -]?in|log[ -]?in|clicks?|clicking|taps?|tapping|button|buttons|fetch|upload|dropdown|toggle|submit|event handler)\b/i;
    if (Object.values(brief).some(text => scripting.test(text) || FRAMEWORK_NAMES.test(text))) {
      return "keep every section visual, using only text, layout and colors. Omit all controls and programming tools";
    }
  } else if (!scope.framework) {
    if (!/\bJavaScript\b/.test(brief.firstVersion)) return "firstVersion must name JavaScript";
    for (const field of ["firstVersion", "firstTask", "demoTarget"]) {
      if (FRAMEWORK_NAMES.test(brief[field])) return field + " names a framework";
    }
  } else if (!brief.firstVersion.toLowerCase().includes(scope.framework.toLowerCase())) {
    return "firstVersion must name " + scope.framework;
  }
  const declared = new Set(skills);
  if (declared.size !== skills.length) return "firstVersionSkills contains duplicates";
  const missing = scope.requiredSkills.filter(skill => !declared.has(skill));
  if (missing.length) return "firstVersionSkills missing " + missing.join(", ");
  if (skills.some(skill => !scope.allowedSkills.includes(skill))) return "firstVersionSkills contains a disallowed ID";
  return null;
}

async function recommendProject(profile, recentIdeas, { selection, inspiration, pick, maxAttempts = MAX_ATTEMPTS, previewControl = false } = {}) {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(new Error("DEEPSEEK_API_KEY is not configured."), {
      status: 503,
    });
  }

  let scope = getProjectScope(profile, selection?.direction);
  const ids = selection ? { conceptId: selection.concept.id, directionId: selection.direction.id } : {};
  if (selection) {
    scope.requiredSkills = [...new Set([...scope.requiredSkills, ...selection.direction.requiredSkills])];
  } else if (inspiration && !scope.pageOnly && !scope.requiredSkills.includes("addInteractivity")) {
    scope.requiredSkills.push("addInteractivity");
  }
  let rejection;
  let extendedBudget = false;
  let contentAttempts = 0;
  const attempts = Math.min(maxAttempts, MAX_ATTEMPTS);
  const action = version => pick ? version.replace(/^(?:HTML and CSS|JavaScript|React|Next\.js|Angular|Svelte|Vue|the framework you already know)\s*—\s*/i, "") : version;
  const recentKeys = (recentIdeas ?? []).map((idea) => {
    const [title, ...firstVersion] = idea.split("\n");
    return ideaKey(title, action(pick ? firstVersion[0] ?? "" : firstVersion.join(" ")));
  });
  const signal = AbortSignal.timeout(25_000);
  try {
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      signal.throwIfAborted();
      try {
        // Only completed content attempts count toward fallback. A success already returned.
        if (pick?.fallback && (contentAttempts === 2 || (pick.creative && attempt === attempts))) {
          pick = { entry: pick.fallback, seen: pick.seen };
          rejection = undefined;
        }
        if (pick) scope = adaptiveScope(profile);
        let result = await generateBrief(
          profile,
          scope,
          apiKey,
          signal,
          recentIdeas,
          { selection, inspiration, pick, rejection, previewControl, extendedBudget },
        );
        signal.throwIfAborted();
        if (pick?.selectedMode === "personalized") {
          const style = presentation(result);
          if (style) return reviewedResult(profile, pick, style);
          rejection = "Choose only a listed palette and type.";
          continue;
        }
        if (pick) {
          contentAttempts++;
          const prepared = prepareBeginner(result, { ...pick, scope, recentIdeas });
          if (prepared.error) {
            rejection = prepared.error;
            continue;
          }
          result = prepared.value;
        }
        const mismatches = Object.keys(ids).filter(key => result?.[key] !== ids[key]);
        if (mismatches.length) {
          rejection = "selection mismatch: " + mismatches.join(", ");
          continue;
        }
        if (!pick && scope.adaptive && typeof result?.demoTarget === "string" && result.demoTarget.trim() &&
            !/\b(?:sample|fictional|simulated|seeded|mock)\b/i.test(result.demoTarget)) {
          result.demoTarget = "Sample data — " + result.demoTarget;
        }
        const { brief, error } = checkBrief(result, { generated: true });
        if (error) {
          rejection = "invalid fields: " + error;
          continue;
        }
        const wording = !previewControl && wordingError(brief);
        if (wording) {
          rejection = wording;
          continue;
        }
        const issue = scopeError(brief, result.firstVersionSkills, scope)
          || (scope.adaptive && adaptiveClaims(brief, scope))
          || (inspiration && inspirationError(brief, scope));
        if (issue) {
          rejection = "outside scope: " + issue;
        } else if (recentIdeaIndex({ ...brief, firstVersion: action(brief.firstVersion) }, recentKeys) !== -1 ||
            (pick?.seen && (similarIdea(brief, recentIdeas) || pick.seen.some(pair =>
              pair.conceptId === result.conceptId && pair.directionId === result.directionId)))) {
          rejection = "repeated idea. Choose a different problem and outcome.";
        } else {
          if (pick?.selectedMode === "original") {
            if (pick.pool.some(item => similarIdea(brief, [item.title + "\n" + item.description], { compareSettings: false }))) {
              rejection = "Choose a different task from the reviewed examples.";
              continue;
            }
            return { source: "deepseek", brief, conceptId: result.conceptId, directionId: result.directionId,
              selectedMode: "original", deliveredMode: "original" };
          }
          if (pick) {
            const { conceptId, directionId } = result;
            const mode = scope.starter ? "starter" : (pick.creative || pick.entry.original) && "inspired";
            return { source: "deepseek", brief, conceptId, directionId, ...(mode && { mode }) };
          }
          if (inspiration) {
            return { source: "deepseek", brief, mode: scope.starter ? "starter" : "inspired",
              conceptId: inspiration.conceptId, directionId: inspiration.directionId };
          }
          const mode = scope.adaptive && (scope.starter ? "starter" : selection?.direction.format && "inspired");
          return { source: "deepseek", brief, ...ids, ...(mode && { mode }) };
        }
      } catch (error) {
        if (
          attempt === attempts ||
          !(error instanceof RetryableDeepSeekError)
        )
          throw error;
        if (error.code === "TOKEN_LIMIT") extendedBudget = true;
        await delay(500 * attempt, undefined, { signal });
      }
    }
  } catch (error) {
    throw signal.reason ?? error;
  }

  if (maxAttempts === 1) throw new Error("Preview rejected: " + rejection);
  throw new Error(
    "DeepSeek returned an incomplete, out-of-scope, or repeated project brief. Last rejection: " + rejection,
  );
}

function recommendBeginner(profile, recentIdeas, pick) {
  return recommendProject(profile, recentIdeas, { pick });
}

async function deliverPilot(profile, recentIdeas, selection) {
  if (selection.selectedMode !== "curated") {
    try {
      return await recommendProject(profile, recentIdeas, {
        pick: { ...selection, creative: selection.selectedMode === "original" },
        maxAttempts: 2,
      });
    } catch {
      // The unseen reviewed entry is reserved for this request even on timeout.
    }
  }
  return reviewedResult(profile, selection);
}

function recommendGuidedProject(profile, recentIdeas = [], seen, usedFormats, random = Math.random) {
  if (profile.assessmentVersion === 2) {
    const pilot = Object.hasOwn(PILOT_TOPICS, profile.interest);
    const selection = pilot ? selectPilot(profile, seen, recentIdeas, random) : selectAdaptive(profile, seen, usedFormats);
    if (!selection.reason) {
      return pilot ? deliverPilot(profile, recentIdeas, selection) : recommendProject(profile, recentIdeas, { selection });
    }
    return { code: selection.reason, error: selection.reason === "NO_FIT"
      ? "No project fits these answers yet. Try changing your preferences."
      : "You’ve seen every match for these answers. Try another interest or time budget." };
  }
  const scope = getProjectScope(profile);
  const selection = selectDirection({ profile, scope, seen });
  if (!selection.reason) return recommendProject(profile, recentIdeas, { selection });
  const inspiration = selectInspiration({ profile, scope, seen });
  if (inspiration) return recommendProject(profile, recentIdeas, { inspiration });
  return { code: "EXHAUSTED", error: "You’ve seen every match for these answers. Revisit your last idea or try another interest." };
}

module.exports = { recommendBeginner, recommendProject, recommendGuidedProject, getProjectScope };

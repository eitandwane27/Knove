const { BRANCHES, FRAMEWORKS, TIME_BUDGETS } = require("../models/recommendationProfile");
const { concepts } = require("../models/adaptiveCatalog");

function evidence({ level, skills }) {
  const independent = key => skills[key] === "independent";
  if (level === "beginner") {
    const result = [];
    for (const key of BRANCHES.beginner) {
      if (!independent(key)) break;
      result.push(key);
    }
    return result;
  }
  const baseline = ["buildWebPage", "addInteractivity"];
  if (level === "advanced") baseline.push("updateData", "buildApi", "saveToDatabase");
  else if (independent("manageState")) baseline.push("updateData");
  return baseline.concat(BRANCHES[level].filter(independent));
}

function adaptiveScope(profile, direction) {
  const skills = evidence(profile);
  const starter = !skills.length;
  const pageOnly = !skills.includes("addInteractivity");
  const framework = !pageOnly && Object.hasOwn(FRAMEWORKS, profile.framework) ? FRAMEWORKS[profile.framework] : null;
  // Narrow even a highly experienced learner to the chosen version.
  const allowedSkills = direction?.requiredSkills ?? skills;
  const smaller = direction && direction.level !== profile.level;
  const guidance = [
    starter ? "Guide a first page from scratch. No experience assumed. Give exact text, a heading and a simple color change."
      : pageOnly ? "Make a responsive static page." : "Use just the selected workflow.",
    smaller ? "Explain in whyItFits that the time available favors a smaller client-side demo over persistence." : "",
    allowedSkills.includes("saveToDatabase") ? "Use your own API and database. Show a reload and recovery from failure." : "",
    allowedSkills.includes("realtime") ? "Use a familiar real-time mechanism. Do not prescribe a transport." : "",
    profile.timeBudget === "weekend" ? "One screen, one outcome." : "Include the specified failure case.",
  ].filter(Boolean).join(" ");
  return { adaptive: true, allowedSkills, requiredSkills: [...allowedSkills], pageOnly, starter, framework,
    timeBudget: profile.timeBudget, guidance, smaller: Boolean(smaller) };
}

const fallback = { advanced: "intermediate", intermediate: "beginner" };

function eligiblePool(profile, catalog = concepts) {
  const skills = evidence(profile);
  const kind = !skills.length ? "guided" : skills.length === 1 ? "static" : "interactive";
  const budget = TIME_BUDGETS.indexOf(profile.timeBudget);
  function pool(level) {
    const options = [];
    for (const concept of catalog) {
      if (concept.interest !== profile.interest) continue;
      for (const direction of concept.directions) {
        const time = TIME_BUDGETS.indexOf(direction.minimumTime);
        if (direction.level !== level || direction.kind !== kind || direction.status !== "reviewed" ||
            time < 0 || time > budget || !direction.requiredSkills.every(k => skills.includes(k))) continue;
        options.push({ concept, direction });
      }
    }
    return options;
  }
  const primary = pool(profile.level);
  return primary.length || !fallback[profile.level] ? primary : pool(fallback[profile.level]);
}

function selectAdaptive(profile, seen = [], usedFormats = [], catalog = concepts, random = Math.random) {
  const options = eligiblePool(profile, catalog);
  if (!options.length) return { reason: "NO_FIT" };
  const matches = ({concept, direction}, pair) => concept.id === pair.conceptId && direction.id === pair.directionId;
  const history = seen.filter(pair => options.some(option => matches(option, pair)) ||
    catalog.some(c => c.id === pair.conceptId && c.directions.some(d => d.status === "reviewed" && d.id === pair.directionId)));
  const candidates = options.filter(option => !history.some(pair => matches(option, pair)) &&
    !(option.direction.format && usedFormats.some(pair => matches(option, pair))));
  if (!candidates.length) return { reason: "EXHAUSTED" };

  // Rank by demonstrated work, not by tools. A connected workflow beats a single action.
  const strength = { updateData: 1, useApi: 2, buildApi: 2, manageState: 4, relatedData: 3, permissions: 3, realtime: 3 };
  const ranked = candidates.map(option => {
    const { concept, direction } = option;
    const fit = direction.requiredSkills.reduce((score, k) =>
      score + (profile.skills[k] === "independent" ? strength[k] ?? 0 : 0), 0);
    return { option, fit, format: Boolean(direction.format), time: TIME_BUDGETS.indexOf(direction.minimumTime),
      familiar: history.some(pair => pair.conceptId === concept.id), tie: random() };
  });
  ranked.sort((a,b) => a.format - b.format || b.fit - a.fit || b.time - a.time || a.familiar - b.familiar || a.tie - b.tie);
  const chosen = ranked[0].option;
  if (chosen.direction.format) {
    chosen.references = catalog.filter(c => c.interest === profile.interest && c.directions.some(d =>
      d.status === "reviewed" && !d.format && d.level === chosen.direction.level)).slice(0,3).map(c => c.payoff);
  }
  return chosen;
}

module.exports = { adaptiveScope, eligiblePool, selectAdaptive, evidence };

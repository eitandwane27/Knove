const { TIME_BUDGETS } = require("../models/recommendationProfile");
const { concepts: catalog } = require("../models/projectCatalog");

function selectDirection({ profile, scope, concepts = catalog, seen = [], counts = {}, random = Math.random }) {
  const budget = TIME_BUDGETS.indexOf(profile.timeBudget);
  const candidates = [];
  let feasible = false;
  for (const concept of concepts) {
    if (concept.interest !== profile.interest || concept.status !== "approved") continue;
    const history = seen.filter(pair => pair.conceptId === concept.id);
    for (const direction of concept.directions) {
      const time = TIME_BUDGETS.indexOf(direction.minimumTime);
      if (direction.status !== "approved" || time < 0 || time > budget) continue;
      const required = new Set([...scope.requiredSkills, ...direction.requiredSkills]);
      if ([...required].some(skill => !scope.allowedSkills.includes(skill) ||
        (profile.skills[skill] !== "independent" && skill !== scope.learningSkill))) continue;
      feasible = true;
      if (history.some(pair => pair.directionId === direction.id)) continue;
      const fit = Number(direction.requiredSkills.includes(scope.workflowSkill)) + Number(time === budget);
      const count = counts[concept.id + "/" + direction.id] ?? 0;
      candidates.push({ concept, direction, fit, familiar: history.length > 0, count });
    }
  }
  if (!candidates.length) return { reason: feasible ? "EXHAUSTED" : "NO_FIT" };

  const compare = (a, b) => b.fit - a.fit || a.familiar - b.familiar || a.count - b.count;
  candidates.sort(compare);
  const ties = candidates.filter(item => compare(item, candidates[0]) === 0);
  const { concept, direction } = ties[Math.floor(random() * ties.length)];
  return { concept, direction };
}

// Reusable formats keep a small topic catalog from dictating every project.
// IDs describe the format, never a model-generated title.
const visualFormats = {
  spotlight: "Design a collectible spotlight on one fictional person, team or event. Give it a signature detail fans would remember.",
  contrast: "Put two rivals or play styles side by side. Make one surprising difference clear through the layout.",
  story: "Tell the story of a dramatic turning point in three short scenes on a single page.",
};
const interactiveFormats = {
  prediction: "Let someone predict what happens in a tense moment, then reveal one surprising outcome and why.",
  experiment: "Let someone change one detail and immediately see its effect on a result fans care about.",
  challenge: "Turn a skill fans argue about into a one-round challenge with a concrete result someone would show a friend.",
};

function selectInspiration({ profile, scope, seen = [], concepts = catalog, random = Math.random }) {
  const conceptId = "inspired-" + profile.interest;
  const formats = scope.pageOnly ? visualFormats : interactiveFormats;
  const available = Object.keys(formats).filter(id =>
    !seen.some(pair => pair.conceptId === conceptId && pair.directionId === id));
  if (!available.length) return null;
  const directionId = available[Math.floor(random() * available.length)];
  const references = concepts
    .filter(c => c.interest === profile.interest && c.status === "approved")
    .slice(0, 3).map(c => c.payoff);
  return { conceptId, directionId, format: formats[directionId], references };
}

module.exports = { selectDirection, selectInspiration };

const test = require("node:test");
const assert = require("node:assert/strict");
const { concepts } = require("../models/projectCatalog");
const { SKILLS } = require("../models/recommendationProfile");
const { getProjectScope } = require("../services/recommendationService");
const { selectDirection, selectInspiration } = require("../services/projectMatcher");

const skills = Object.fromEntries(Object.keys(SKILLS).map(id => [id, "independent"]));
const base = { skills, interest: "sports", challengePreference: "use-what-i-know", timeBudget: "month-or-more" };

test("every fresh quiz profile has a project path with no assumed interactivity", () => {
  const ratings = ["new", "with-help", "independent"];
  for (const interest of ["sports","gaming"]) {
    for (const timeBudget of ["weekend","few-weeks","month-or-more"]) {
      for (let i=0; i<3**7; i++) {
        const answers = Object.fromEntries(Object.keys(skills).map((id,j)=>[id, ratings[Math.floor(i/3**j)%3]]));
        const profile = {...base, interest, timeBudget, skills:answers};
        const scope = getProjectScope(profile);
        const choice = selectDirection({profile,scope});
        const visual = answers.buildWebPage!=="independent" || answers.addInteractivity!=="independent";
        assert.equal(Boolean(scope.pageOnly),visual);
        if (visual) assert.equal(choice.reason,"NO_FIT");
        if (choice.reason) {
          const fallback = selectInspiration({profile,scope});
          assert.ok(fallback.format && fallback.references.length);
          assert.equal(fallback.conceptId,"inspired-"+interest);
        }
      }
    }
  }
});
const drafts = concepts.filter(c => c.status === "approved").map(c => ({
  ...c, status: "approved", directions: c.directions.map(d => ({ ...d, status: "approved" })),
}));
function pick(overrides = {}, options = {}) {
  const profile = { ...base, ...overrides };
  return selectDirection({ profile, scope: getProjectScope(profile), concepts: drafts, random: () => 0, ...options });
}

test("filters by release, time, topic and actual ratings", () => {
  assert.equal(pick({}, { concepts: concepts.filter(c => c.status !== "approved") }).reason, "NO_FIT");
  assert.equal(pick({ timeBudget: "weekend" }).reason, "NO_FIT");
  assert.equal(pick({ interest: "gaming", timeBudget: "weekend" }).concept.id, "pc-or-pass");
  assert.equal(pick().concept.id, "my-starting-five");
  const fresh = Object.fromEntries(Object.keys(skills).map(id => [id, "new"]));
  assert.equal(pick({ skills: fresh }).reason, "NO_FIT");
  assert.equal(pick({ skills: { ...skills, buildWebPage: "new" } }).reason, "NO_FIT");
  const helped = { ...skills, manageState: "with-help" };
  assert.equal(pick({ skills: helped }).reason, "NO_FIT");
  assert.equal(pick({ skills: helped, challengePreference: "learn-one-skill" }).direction.id, "cap-repair");
});

test("allows known backend skills without React and rejects unmeasured skills", () => {
  const custom = requiredSkills => ({ concepts: [{ ...drafts[0], directions: [{ ...drafts[0].directions[0], requiredSkills }] }] });
  const backend = custom(["buildWebPage", "addInteractivity", "useApi", "buildApi", "saveToDatabase"]);
  assert.equal(pick({ framework: "none" }, backend).direction.id, "cap-repair");
  assert.equal(pick({}, custom(["videoProcessing"])).reason, "NO_FIT");
  assert.equal(pick({}, custom(["buildWebPage"])).direction.id, "cap-repair");
});

test("prefers fit, unseen concepts, lower counts and finally random ties", () => {
  const first = { conceptId: "my-starting-five", directionId: "cap-repair" };
  const swap = { conceptId: "draft-night", directionId: "late-swap" };
  const split = { conceptId: "draft-night", directionId: "initial-split" };
  assert.equal(pick({}, { seen: [swap], random: () => 0.99 }).concept.id, first.conceptId);
  assert.equal(pick({}, { seen: [first, swap] }).direction.id, split.directionId);
  assert.equal(pick({}, { seen: [first, swap, split] }).reason, "EXHAUSTED");
  assert.equal(pick({}, { counts: { "my-starting-five/cap-repair": 3 } }).direction.id, swap.directionId);
  assert.equal(pick({}, { random: () => 0.99 }).direction.id, split.directionId);
  assert.equal(pick({ interest: "gaming", timeBudget: "few-weeks" }).concept.id, "patch-diff");
});

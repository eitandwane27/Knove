const test = require("node:test");
const assert = require("node:assert/strict");
const { validateProfile } = require("../models/recommendationProfile");
const { getProjectScope, recommendGuidedProject } = require("../services/recommendationService");

const keys = {
  beginner: ["buildWebPage", "addInteractivity", "updateData"],
  intermediate: ["manageState", "useApi", "buildApi"],
  advanced: ["relatedData", "permissions", "realtime"],
};
const ratings = ["new", "with-help", "independent"];

test("a read-only API does not authorize a server, nor does basic storage imply an external API", () => {
  const { adaptiveClaims } = require("../services/adaptiveClaims");
  const read = getProjectScope(quiz("intermediate",6));
  const store = getProjectScope(quiz("advanced",0));
  for (const stretchFeature of ["Build a server that returns JSON.", "Create a POST /scores route.",
    "Build a seat reservation system.", "Pick a seat.", "Write your own endpoint.", "Add a database."]) {
    assert.ok(adaptiveClaims({stretchFeature},read),stretchFeature);
  }
  assert.ok(adaptiveClaims({practiceNext:"Fetch prices from the Steam API."},store));
  assert.ok(adaptiveClaims({practiceNext:"Connect to the steam api for fresh prices."},store));
  assert.ok(adaptiveClaims({stretchFeature:"Push updates to other devices instantly."},store));
  assert.ok(adaptiveClaims({stretchFeature:"Create a venue table and a separate fixture table."},store));
  assert.ok(adaptiveClaims({stretchFeature:"Stream the score live to all viewers."},store));
  assert.equal(adaptiveClaims({practiceNext:"The API saves a single record."},store),null);
  assert.equal(adaptiveClaims({firstVersion:"Save a target through your own API and database."},store),null);
  assert.equal(adaptiveClaims({firstVersion:"Read the game API."},read),null);
});

test("offline preview schedules three successive requests for each of 18 distinct profiles", () => {
  const { matrix } = require("../scripts/previewAdaptive");
  const profiles = matrix();
  assert.equal(new Set(profiles.map(p => JSON.stringify(p))).size,18);
  assert.ok(profiles.every(p => validateProfile(p).profile && Object.values(p.skills).every(r => r === "independent")));
});
function quiz(level, n = 26, interest = "sports", timeBudget = "month-or-more") {
  const skills = Object.fromEntries(keys[level].map((id, i) => [id, ratings[Math.floor(n / 3 ** i) % 3]]));
  return { assessmentVersion: 2, level, interest, timeBudget, skills };
}

test("accepts only versioned, exact branch answers and at most 12 unique used slots", () => {
  const good = quiz("advanced");
  assert.deepEqual(validateProfile(good).profile, good);
  const slot = { conceptId: "inspired-sports", directionId: "experiment" };
  for (const change of [
    { assessmentVersion: 1 }, { assessmentVersion: undefined }, { level: undefined }, { level: "constructor" },
    { skills: {} }, { skills: quiz("intermediate").skills }, { skills: { ...good.skills, manageState: "new" } },
    { skills: { ...good.skills, permissions: true } }, { challengePreference: "use-what-i-know" },
    { experienceLevel: "expert" }, { usedFormats: [slot, slot] }, { usedFormats: false },
    { usedFormats: Array.from({length:13}, (_, i) => ({ ...slot, directionId: String(i) })) },
    { framework: "invalid" }, { interest: "other" }, { timeBudget: "year" },
  ]) assert.ok(validateProfile({ ...good, ...change }).error, JSON.stringify(change));
  assert.deepEqual(validateProfile({ ...good, usedFormats: [slot, { ...slot, directionId: "unknown" }] }).usedFormats, [slot]);
  assert.ok(validateProfile({ ...quiz("advanced"), skills: undefined }).error);
});

const page = ["buildWebPage"];
const click = [...page, "addInteractivity"];
const local = [...click, "updateData"];
const stored = [...local, "buildApi", "saveToDatabase"];
function expected({level, skills:s}) {
  const owns = key => s[key] === "independent";
  if (level === "beginner") return !owns("buildWebPage") ? [] :
    !owns("addInteractivity") ? page : owns("updateData") ? local : click;
  if (level === "advanced") return [...stored, ...keys.advanced.filter(owns)];
  return [...(owns("manageState") ? local : click), ...keys.intermediate.filter(owns)];
}

test("486 profiles have feasible, released, prerequisite-safe options before history", () => {
  const { eligiblePool, selectAdaptive } = require("../services/adaptiveMatcher");
  let count = 0;
  for (const level of Object.keys(keys)) for (let n = 0; n < 27; n++)
    for (const time of ["weekend","few-weeks","month-or-more"]) for (const interest of ["sports","gaming"]) {
      const profile = { ...quiz(level,n,interest,time), framework: "react" };
      const skills = expected(profile);
      const scope = getProjectScope(profile);
      assert.deepEqual(new Set(scope.allowedSkills), new Set(skills));
      assert.equal(scope.framework, skills.includes("addInteractivity") ? "React" : null);
      const options = eligiblePool(profile);
      assert.ok(options.length, JSON.stringify(profile));
      assert.ok(options.some(o => !o.direction.format));
      const seen = [];
      for (let i=0; i<options.length; i++) {
        const {concept,direction} = selectAdaptive(profile,seen);
        assert.ok(options.some(o => o.direction === direction && o.concept === concept));
        assert.ok(!seen.some(p => p.conceptId === concept.id && p.directionId === direction.id));
        seen.push({conceptId:concept.id,directionId:direction.id});
      }
      assert.equal(selectAdaptive(profile,seen).reason,"EXHAUSTED");
      for (const {concept, direction:d} of options) {
        assert.equal(concept.interest, interest);
        assert.equal(d.status, "reviewed");
        assert.equal(d.level, level === "advanced" && time !== "month-or-more" ? "intermediate" : level);
        assert.ok(d.requiredSkills.every(k => skills.includes(k)), d.id);
        if (d.requiredSkills.includes("saveToDatabase")) assert.equal(time,"month-or-more");
        if (time === "weekend") assert.equal(d.minimumTime,"weekend");
        if (level === "beginner") assert.equal(d.kind, skills.length === 0 ? "guided" : skills.length === 1 ? "static" : "interactive");
        for (const k of ["dataSource","decision","demoInput","visibleOutcome","failureCase","exclusions"]) assert.ok(d[k]?.length, d.id + k);
      }
      count++;
    }
  assert.equal(count,486);
});

test("the six cases and four existing IDs remain distinct and technically gated", () => {
  const { eligiblePool, selectAdaptive } = require("../services/adaptiveMatcher");
  const ids = profile => eligiblePool(profile).filter(o => !o.direction.format).map(o => o.direction.id);
  const all = new Set();
  for (const interest of ["sports", "gaming"]) {
    for (const n of [0,2,8,26]) assert.ok(ids(quiz("beginner",n,interest,"weekend")).length);
    assert.ok(ids(quiz("intermediate",0,interest,"weekend")).length);
    assert.ok(ids(quiz("advanced",0,interest)).length);
    for (const level of ["advanced","intermediate"]) {
      const profile = quiz(level,26,interest);
      const chosen = selectAdaptive(profile);
      assert.equal(chosen.direction.level,level);
      assert.ok(chosen.direction.requiredSkills.includes(level === "advanced" ? "relatedData" : "manageState")
        || (level === "intermediate" && chosen.direction.id === "server-filter"));
      eligiblePool(profile).forEach(o => all.add(o.concept.id + "/" + o.direction.id));
    }
  }
  for (const pair of ["my-starting-five/cap-repair","draft-night/late-swap","pc-or-pass/playtime","patch-diff/cooldown",
    "scoreboard/simulated","scoreboard/stored","scoreboard/synchronized","league/conflict","scouting/seasons",
    "price-history/target","tournament/dispute","party-finder/matching"]) assert.ok(all.has(pair),pair);
  assert.ok(!ids(quiz("advanced",8)).includes("synchronized"));
  assert.ok(!ids(quiz("advanced",20,"gaming")).includes("dispute"));
  for (const interest of ["sports","gaming"]) {
    const ui = selectAdaptive(quiz("intermediate",2,interest));
    assert.ok(ui.direction.requiredSkills.includes("manageState"));
    assert.ok(!ui.direction.requiredSkills.includes("buildApi"));
  }
  assert.ok(!ids(quiz("intermediate",18)).includes("server-filter"));
  assert.ok(ids(quiz("intermediate",24)).includes("server-filter"));
});

test("exhaustion and evicted slots cannot cause descent or a provider call", async () => {
  const { eligiblePool, selectAdaptive } = require("../services/adaptiveMatcher");
  const profile = quiz("advanced",0);
  const seen = eligiblePool(profile).filter(o => !o.direction.format).map(({concept,direction}) =>
    ({conceptId:concept.id,directionId:direction.id}));
  const used = ["prediction","experiment","challenge"].map(directionId => ({conceptId:"inspired-sports",directionId}));
  assert.equal(selectAdaptive(profile,seen,used.slice(1)).direction.id,"prediction");
  assert.equal(selectAdaptive(profile,seen,used).reason,"EXHAUSTED");
  assert.equal((await recommendGuidedProject(profile,[],seen,used)).code,"EXHAUSTED");
  assert.equal(selectAdaptive(profile,[],[],[]).reason,"NO_FIT");
  assert.equal(selectAdaptive(quiz("advanced",0,"sports","weekend")).direction.level,"intermediate");
});

test("comparable fits prefer an unseen concept and drafts cannot open a pool", () => {
  const {selectAdaptive} = require("../services/adaptiveMatcher");
  const p = quiz("intermediate",0);
  const d = { id:"first", level:"intermediate", status:"reviewed", kind:"interactive", requiredSkills:click, minimumTime:"weekend" };
  const a = { interest:"sports", id:"a", directions:[d,{...d,id:"second"}] };
  const b = { interest:"sports", id:"b", directions:[d] };
  const draft = { ...a, directions:[{...d,status:"preview"}] };
  const seen = [{conceptId:"a",directionId:"first"},{conceptId:"b",directionId:"unknown"}];
  assert.equal(selectAdaptive(p,seen,[],[a,b],()=>0).concept.id,"b");
  assert.equal(selectAdaptive(p,seen,[],[a],()=>0).direction.id,"second");
  assert.equal(selectAdaptive(p,[],[],[draft]).reason,"NO_FIT");
});

test("private music rehearsal uses the same selection rules without enabling another public topic", () => {
  const {selectAdaptive} = require("../services/adaptiveMatcher");
  const profile = quiz("intermediate",2,"music","few-weeks");
  assert.ok(validateProfile(profile).error);
  const rehearsal = { interest:"music", label:"Music", id:"encore", title:"Encore or curfew?",
    audience:"local bands", situation:"The venue closes at ten.", payoff:"Fit the encore before curfew.",
    directions:[{id:"set-length", level:"intermediate", kind:"interactive", minimumTime:"few-weeks",
      requiredSkills:[...local,"manageState"], status:"reviewed", dataSource:"Sample set list", decision:"Cut one track and update the finish time.",
      demoInput:"Start at 9:45 with 18 minutes of songs. Drop a four-minute track.",
      visibleOutcome:"9:59 finish with one minute spare.", failureCase:"Flag overruns.", exclusions:"No playback."}] };
  const format = { interest:"music", label:"Music", id:"inspired-music", audience:"choir directors",
    situation:"Two voices share a solo.", payoff:"Hear both across the set.",
    directions:[{id:"experiment", format:true, level:"intermediate", kind:"interactive", minimumTime:"weekend",
      requiredSkills:click, status:"reviewed", dataSource:"Sample running order", decision:"Choose an opener to reveal the final soloist.",
      demoInput:"Pick an alto opener.", visibleOutcome:"The tenor closes.", failureCase:"Prompt before selection.", exclusions:"No audio."}] };
  const catalog = [format,rehearsal];
  assert.equal(selectAdaptive(profile,[],[],catalog).concept.id,"encore");
  const seen = [{conceptId:"encore",directionId:"set-length"}];
  assert.equal(selectAdaptive(profile,seen,[],catalog).direction.id,"experiment");
  assert.equal(selectAdaptive(profile,seen,[{conceptId:"inspired-music",directionId:"experiment"}],catalog).reason,"EXHAUSTED");
});

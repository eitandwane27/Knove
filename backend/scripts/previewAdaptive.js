// Run with --live only for an authorized paid review. stdout is JSON Lines.
// Preview status changes stay on this local copy. No request can opt into it.
const { checkLimit, withCallLimit, track } = require("./previewCalls");
const { BRANCHES, TIME_BUDGETS, INTEREST_TOPICS, SKILLS } = require("../models/recommendationProfile");
const { selectDirection } = require("../services/projectMatcher");
const { concepts } = require("../models/adaptiveCatalog");
const { selectAdaptive, eligiblePool } = require("../services/adaptiveMatcher");
const { recommendProject, getProjectScope } = require("../services/recommendationService");

function fixture(interest, level, timeBudget, independent = BRANCHES[level]) {
  const skills = Object.fromEntries(BRANCHES[level].map(k => [k, independent.includes(k) ? "independent" : "new"]));
  return { assessmentVersion: 2, level, timeBudget, interest, framework: "none", skills };
}

function matrix() {
  return Object.keys(INTEREST_TOPICS).flatMap(interest => Object.keys(BRANCHES).flatMap(level =>
    TIME_BUDGETS.map(time => fixture(interest, level, time))));
}

async function preview() {
  const live = process.argv.includes("--live");
  const limit = Number(process.argv.find(a => a.startsWith("--limit="))?.slice(8) ?? 100);
  checkLimit(limit);
  if (!live) return report(false, limit, { calls: 0 });
  if (!process.env.DEEPSEEK_API_KEY?.trim()) throw Error("Load backend/.env before running live previews");
  await withCallLimit(limit, budget => report(true, limit, budget));
}

async function report(live, limit, budget) {
  const only = process.argv.find(a => a.startsWith("--only="))?.slice(7).split(",");
  const catalog = structuredClone(concepts);
  for (const c of catalog) for (const d of c.directions) if (d.status === "preview") d.status = "reviewed";
  const covered = new Set();
  async function run(profile, selection, recent, stage) {
    const {concept, direction, reason} = selection;
    const pair = reason ? {} : {conceptId:concept.id, directionId:direction.id};
    const row = {stage, profile, ...pair, reason, attempts:[]};
    const start = Date.now();
    try {
      if (live && !reason) {
        const result = await track(row.attempts, () => recommendProject(profile, recent, { selection }));
        row.brief = result.brief;
      }
      if (!reason) covered.add(direction.id);
    } catch (err) {
      row.error = err.message;
    }
    console.log(JSON.stringify({...row, ms: Date.now() - start}));
    if (row.error || reason) return;
    if (row.brief) recent.unshift(row.brief.title + "\n" + row.brief.firstVersion);
    return pair;
  }

  async function batch(items, task) {
    const todo = items.slice();
    await Promise.all(Array.from({length:3}, async () => {
      while (todo.length && budget.calls < limit) await task(todo.shift());
    }));
  }
  if (process.argv.includes("--compare")) {
    for (const interest of Object.keys(INTEREST_TOPICS)) {
      for (const full of [false,true]) {
        const skills = Object.fromEntries(Object.keys(SKILLS).map(id => [id,
          full || ["buildWebPage","addInteractivity","manageState"].includes(id) ? "independent" : "new"]));
        const profile = { skills, interest, challengePreference:"use-what-i-know", timeBudget:"month-or-more", framework:"none" };
        const selection = selectDirection({profile,scope:getProjectScope(profile),random:()=>0});
        await run(profile,selection,[],"legacy");
      }
    }
    console.error("Provider calls: " + budget.calls);
    return;
  }
  if (!only) await batch(matrix(), async profile => {
    const seen = [], recent = [];
    for (let i=0; i<3 && budget.calls < limit; i++) {
      const selection = selectAdaptive(profile, seen, [], catalog);
      const pair = await run(profile, selection, recent, "matrix");
      if (pair) seen.push(pair);
    }
  });
  const targets = [];
  for (const concept of catalog) for (const d of concept.directions) {
    if (only ? !only.includes(d.id) : d.format || covered.has(d.id)) continue;
    if (process.argv.includes("--static") && d.kind !== "static") continue;
    const profile = fixture(concept.interest, d.level, d.minimumTime, d.requiredSkills);
    const selection = eligiblePool(profile, catalog).find(o => o.direction === d);
    if (!selection) throw Error("Ineligible preview " + d.id);
    targets.push({profile, selection});
  }
  await batch(targets, ({profile,selection}) => run(profile,selection,[],"target"));
  console.error("Provider calls: " + budget.calls);
}

if (require.main === module) preview().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = { matrix };

// stdout is JSON Lines. Only an authorized --live --limit=N run contacts the provider.
const { parseArgs } = require("node:util");
const { entries, entryKey } = require("../models/beginnerCatalog");
const { BRANCHES } = require("../models/recommendationProfile");
const { pickBeginner } = require("../services/beginnerMatcher");
const { recommendBeginner } = require("../services/recommendationService");
const { checkLimit, withCallLimit, track } = require("./previewCalls");

const rows = ["guided", "page", "click", "update"];
const groups = [...new Set(entries.map(e => e.interest))].flatMap(interest => rows.map(row => ({ interest, row })));
const sameGroup = (a, b) => a.interest === b.interest && a.row === b.row;

function targets(catalog) {
  return [...new Map(catalog.filter(e => e.status === "reviewed").map(e => [entryKey(e), e])).values()];
}

function coverage(catalog) {
  const reviewed = new Set(targets(catalog).map(entryKey));
  const missing = entries.filter(e => !e.original && !reviewed.has(entryKey(e))).map(entryKey);
  for (const group of groups) {
    const originals = entries.filter(e => sameGroup(e, group) && e.original && reviewed.has(entryKey(e)));
    if (originals.length < 2) missing.push(group.interest + ":" + group.row + ":originals (" + originals.length + "/2)");
  }
  return { ready: !missing.length, missing };
}

function fixture({ interest, row, minimumTime = "weekend" }) {
  const skills = Object.fromEntries(BRANCHES.beginner.map((key, i) =>
    [key, i < rows.indexOf(row) ? "independent" : "new"]));
  return { assessmentVersion: 2, level: "beginner", interest, timeBudget: minimumTime, skills, framework: "none" };
}

async function sample(stage, profile, recent, pick, generate) {
  const { entry, fallback } = pick;
  const record = { stage, profile, row: entry.row, attemptedKey: entryKey(entry), revision: entry.revision,
    deliveredKey: null, attempts: [] };
  const start = Date.now();
  if (generate) {
    try {
      const { conceptId, directionId, brief } = await track(record.attempts, () => generate(profile, recent, pick));
      const delivered = [entry, fallback].find(e => e && e.conceptId === conceptId && e.directionId === directionId);
      if (!delivered || !brief) throw Error("Unexpected preview result");
      Object.assign(record, { conceptId, directionId, brief, deliveredKey: entryKey(delivered), deliveredRevision: delivered.revision });
    } catch (error) {
      record.error = error.message;
    }
  } else {
    record.planned = true;
  }
  return { ...record, ms: Date.now() - start };
}

async function runSequence(profile, catalog, generate, available = () => true) {
  const seen = [], recent = [], results = [];
  for (let step = 1; step <= 3 && available(); step++) {
    const pick = pickBeginner(profile, seen, [], catalog);
    if (pick.reason) throw Error(pick.reason);
    const record = await sample("sequence", profile, recent.slice(), pick, generate);
    results.push({ ...record, step });
    if (record.error) continue;
    const { conceptId, directionId } = record.planned ? pick.entry : record;
    seen.unshift({ conceptId, directionId });
    if (record.brief) recent.unshift(record.brief.title + "\n" + record.brief.firstVersion);
  }
  return results;
}

async function preview(args, emit = row => console.log(JSON.stringify(row))) {
  const { values } = parseArgs({ args, options: {
    live: { type: "boolean", default: false }, limit: { type: "string" }, only: { type: "string" },
    "reviewed-sequences": { type: "boolean", default: false },
  } });
  const { live, only } = values;
  const reviewedOnly = values["reviewed-sequences"];
  if (reviewedOnly && only !== undefined) throw Error("Cannot combine --reviewed-sequences and --only");
  const limit = Number(values.limit ?? (live ? 0 : 100));
  checkLimit(limit);
  const actual = coverage(entries);
  emit({ stage: "coverage", coverage: actual, live });
  if (reviewedOnly && !actual.ready) throw Error("Reviewed coverage is incomplete");
  const catalog = reviewedOnly ? entries : entries.map(e => ({ ...e, status: "reviewed" }));
  const all = targets(catalog);
  const selected = all.filter(e => only === undefined || entryKey(e) === only);
  if (!selected.length) throw Error("Unknown --only entry key");
  const generate = live ? recommendBeginner : null;

  async function report(budget) {
    const available = () => budget.calls < limit;
    async function batch(items, task) {
      const queue = items.slice();
      // Wait for every worker before restoring fetch, even if one fails.
      const workers = await Promise.allSettled(Array.from({ length: 3 }, async () => {
        while (queue.length && available()) await task(queue.shift());
      }));
      const failure = workers.find(worker => worker.status === "rejected");
      if (failure) throw failure.reason;
    }
    if (!reviewedOnly) await batch(selected, async entry => {
      const references = entry.original ? all.filter(e => !e.original && sameGroup(entry, e)).slice(0, 2) : [];
      emit(await sample("target", fixture(entry), [], { entry, references, fallback: null }, generate));
    });
    if (!only) await batch(groups, async group => {
      for (const record of await runSequence(fixture(group), catalog, generate, available)) emit(record);
    });
    console.error("Provider calls: " + budget.calls);
  }
  if (!live) return report({ calls: 0 });
  if (!process.env.DEEPSEEK_API_KEY?.trim()) throw Error("Load backend/.env before running live previews");
  await withCallLimit(limit, report);
}

if (require.main === module) preview(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = { coverage, targets, runSequence, preview };

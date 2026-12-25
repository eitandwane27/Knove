const { entries, projectsByInterest } = require("../models/beginnerCatalog");
const { TIME_BUDGETS } = require("../models/recommendationProfile");
const { evidence } = require("./adaptiveMatcher");

const rows = ["guided", "page", "click", "update"];
const matches = (entry, pair) => entry.conceptId === pair.conceptId && entry.directionId === pair.directionId;

function pickBeginner(profile, seen = [], usedFormats = [], catalog = entries, random = Math.random) {
  if (profile.level !== "beginner") return { reason: "NO_FIT" };
  const row = rows[evidence(profile).length];
  const budget = TIME_BUDGETS.indexOf(profile.timeBudget);
  const rowEntries = catalog.filter(entry => entry.interest === profile.interest && entry.row === row);
  const reviewed = rowEntries.filter(entry => {
    const minimum = TIME_BUDGETS.indexOf(entry.minimumTime);
    return entry.status === "reviewed" && minimum >= 0 && minimum <= budget;
  });
  const approved = reviewed.filter(entry => !entry.original);
  // Originals need at least one compatible reviewed example, even after it has been seen.
  if (!approved.length) return { reason: "NO_FIT" };

  const remaining = reviewed.filter(entry => !seen.some(pair => matches(entry, pair)) &&
    !(entry.original && usedFormats.some(pair => matches(entry, pair))));
  if (!remaining.length) return { reason: "EXHAUSTED" };

  const history = seen.map(pair => rowEntries.find(entry => matches(entry, pair))).filter(Boolean);
  const preferOriginal = history.some(entry => !entry.original) && !history[0].original;
  const preferred = remaining.filter(entry => entry.original === preferOriginal);
  const choose = options => options[Math.floor(random() * options.length)];
  const entry = choose(preferred.length ? preferred : remaining);
  const unseenApproved = remaining.filter(entry => !entry.original);
  return {
    entry,
    fallback: entry.original && unseenApproved.length ? choose(unseenApproved) : null,
    references: entry.original ? approved.slice(0, 2) : [],
  };
}

function selectPilot(profile, seen = [], recent = [], random = Math.random) {
  if (profile.level !== "beginner") return { reason: "NO_FIT" };
  const row = rows[evidence(profile).length];
  const budget = TIME_BUDGETS.indexOf(profile.timeBudget);
  const pool = (projectsByInterest.get(profile.interest) ?? []).filter(item => item.status === "reviewed" &&
    item.row === row && TIME_BUDGETS.indexOf(item.minimumTime) <= budget);
  if (!pool.length) return { reason: "NO_FIT" };
  const titles = new Set(recent.map(text => text.split("\n")[0].trim().toLowerCase()));
  const remaining = pool.filter(item => !seen.some(pair => matches(item, pair)) && !titles.has(item.title.toLowerCase()));
  if (!remaining.length) return { reason: "EXHAUSTED" };
  return { selectedMode: "curated", entry: remaining[Math.floor(random() * remaining.length)], pool, seen };
}

// Legacy preview tooling still exercises the revision-based catalog.
module.exports = { pickBeginner, selectPilot };

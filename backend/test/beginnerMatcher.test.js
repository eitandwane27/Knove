const test = require("node:test");
const assert = require("node:assert/strict");
const { validateProfile, SKILLS, BRANCHES, PILOT_TOPICS, PILOT_SLOTS } = require("../models/recommendationProfile");
const { entries } = require("../models/beginnerCatalog");
const { fixture, reviewedCopy } = require("../test-support/beginner");
const { pickBeginner } = require("../services/beginnerMatcher");

const pair = ({ conceptId, directionId }) => ({ conceptId, directionId });
const first = () => 0;

test("a later skill cannot bypass a missing prerequisite", () => {
  const p = fixture("fitness","update");
  p.skills.buildWebPage = "with-help";
  p.framework = "react";
  assert.equal(pickBeginner(p, [], [], reviewedCopy()).entry.row, "guided");
});

test("pilot profiles must use the beginner branch", () => {
  const p = fixture("personal-finance","click");
  assert.deepEqual(validateProfile(p).profile, p);
  assert.ok(validateProfile({...p,level:"advanced"}).error);
  assert.ok(validateProfile({...p,assessmentVersion:undefined}).error);
  for (const interest of ["fitness", "personal-finance"]) {
    const ratings = keys => Object.fromEntries(keys.map(key => [key, "independent"]));
    assert.ok(validateProfile({ interest, timeBudget: "weekend", skills: ratings(Object.keys(SKILLS)) }).error);
    for (const level of ["intermediate", "advanced"]) {
      assert.ok(validateProfile({ ...p, interest, level, skills: ratings(BRANCHES[level]) }).error);
    }
  }
});

test("pilot format exclusions are isolated from legacy IDs and selection hints", () => {
  assert.equal(PILOT_TOPICS.music, "Music");
  assert.deepEqual(PILOT_SLOTS, { visual: ["visual-1", "visual-2", "visual-3"], interactive: ["interactive-1", "interactive-2", "interactive-3"] });
  const p = fixture("fitness", "page");
  const valid = { conceptId: "inspired-fitness", directionId: "visual-1" };
  const other = { conceptId: "inspired-personal-finance", directionId: "interactive-1" };
  const legacy = { conceptId: "inspired-sports", directionId: "spotlight" };
  const mixed = { ...valid, directionId: "spotlight" };
  assert.deepEqual(validateProfile({ ...p, usedFormats: [valid, other, legacy, legacy, mixed], entry: "gym", status: "reviewed" }), { profile: p, usedFormats: [valid, other] });
  assert.ok(validateProfile({ ...p, usedFormats: [valid, valid] }).error);
  assert.ok(validateProfile({ ...p, usedFormats: Array(13).fill(legacy) }).error);
  const intermediate = { ...p, level: "intermediate", interest: "sports",
    skills: { manageState: "new", useApi: "new", buildApi: "new" } };
  assert.deepEqual(validateProfile({ ...intermediate, usedFormats: [valid, valid, legacy] }).usedFormats, [legacy]);
});

test("162 profiles choose the exact reviewed row, alternate and exhaust unique pairs", () => {
  let count = 0;
  const ratings = ["new", "with-help", "independent"];
  const rows = ["guided", "page", "click", "update"];
  const catalog = reviewedCopy();
  for (const interest of ["fitness", "personal-finance"])
    for (const budget of ["weekend", "few-weeks", "month-or-more"])
      for (const a of ratings) for (const b of ratings) for (const c of ratings) {
        const p = fixture(interest, "guided", budget);
        p.skills = { buildWebPage: a, addInteractivity: b, updateData: c };
        const prefix = [a, b, c].findIndex(rating => rating !== "independent");
        const row = rows[prefix === -1 ? 3 : prefix];
        const seen = [];
        const used = [];
        let remaining = catalog.filter(e => e.interest === interest && e.row === row).length;
        while (remaining--) {
          const { entry, fallback, references } = pickBeginner(p, seen, used, catalog, first);
          assert.equal(entry.row, row);
          assert.equal(entry.interest, interest);
          assert.equal(entry.status, "reviewed");
          const id = pair(entry);
          assert.ok(!seen.some(previous => previous.conceptId === id.conceptId && previous.directionId === id.directionId));
          if (seen.length < 2) assert.equal(entry.original, seen.length === 1);
          if (entry.original) {
            assert.ok(references.length >= 1 && references.length <= 2);
            assert.ok(references.every(e => e.interest === interest && e.row === row && !e.original && e.status === "reviewed"));
            const approvedRemaining = catalog.filter(e => e.interest === interest && e.row === row && !e.original && !seen.some(p => p.conceptId === e.conceptId && p.directionId === e.directionId));
            assert.equal(Boolean(fallback), Boolean(approvedRemaining.length));
            if (fallback) assert.ok(approvedRemaining.includes(fallback));
            used.push(id);
          } else {
            assert.equal(fallback, null);
            assert.deepEqual(references, []);
          }
          seen.unshift(id);
        }
        assert.deepEqual(pickBeginner(p, seen, used, catalog), { reason: "EXHAUSTED" });
        count++;
      }
  assert.equal(count, 162);
});

test("shared slots affect turn order without sharing approved history", () => {
  const catalog = reviewedCopy();
  const guided = fixture("fitness", "guided");
  const page = fixture("fitness", "page");
  const seen = [];
  const next = (p, original) => {
    const { entry } = pickBeginner(p, seen, [], catalog, first);
    assert.equal(entry.original, original);
    seen.unshift(pair(entry));
    return entry;
  };
  next(guided, false);
  next(page, false);
  const original = next(guided, true);
  next(page, false);
  const nextOriginal = next({ ...page, timeBudget: "month-or-more" }, true);
  assert.notEqual(nextOriginal.directionId, original.directionId);
  const previouslyUsed = [pair(original)];
  const evicted = pickBeginner(page, [seen[1]], previouslyUsed, catalog, first);
  assert.equal(evicted.entry.original, true);
  assert.notEqual(evicted.entry.directionId, original.directionId);
});

test("only reviewed versions are eligible and skill rows do not downgrade", () => {
  const p = fixture("fitness", "page");
  assert.deepEqual(pickBeginner(p, [], [], entries), { reason: "NO_FIT" });
  const catalog = reviewedCopy();
  const held = catalog.find(e => e.interest === "fitness" && e.row === "page" && e.original);
  held.status = "held";
  const sibling = catalog.find(e => e.interest === "fitness" && e.row === "guided" && e.directionId === held.directionId);
  assert.equal(sibling.status, "reviewed");
  const approved = pickBeginner(p, [], [], catalog, first).entry;
  const next = pickBeginner(p, [pair(approved)], [], catalog, first).entry;
  assert.equal(next.original, true);
  assert.notEqual(next.directionId, held.directionId);
  for (const entry of catalog.filter(e => e.interest === "fitness" && e.row === "page")) entry.status = "held";
  assert.deepEqual(pickBeginner(p, [], [], catalog), { reason: "NO_FIT" });
});

test("selection uses the injected random uniformly across the preferred source", () => {
  const p = fixture("fitness", "update");
  const catalog = reviewedCopy();
  const approved = catalog.filter(e => e.interest === p.interest && e.row === "update" && !e.original);
  assert.deepEqual([0, 0.5, 0.9999].map(value => pickBeginner(p, [], [], catalog, () => value).entry), approved);
  const originalOnly = catalog.filter(e => e.original);
  assert.deepEqual(pickBeginner(p, [], [], originalOnly), { reason: "NO_FIT" });
});

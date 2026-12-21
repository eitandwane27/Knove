const test = require("node:test");
const assert = require("node:assert/strict");
const { entries, enableLocalBeginnerCatalog } = require("../models/beginnerCatalog");
const { coverage } = require("../scripts/previewBeginner");
const { pickBeginner } = require("../services/beginnerMatcher");
const { fixture } = require("../test-support/beginner");

enableLocalBeginnerCatalog();

test("localhost beginner content covers every row", () => {
  const result = coverage(entries);
  assert.deepEqual(result.missing, []);
  assert.equal(result.ready, true);
});

test("all 162 profiles can exhaust the published pool starting with an approved and an original", () => {
  const ratings = ["new", "with-help", "independent"];
  const rows = ["guided", "page", "click", "update"];
  let covered = 0;
  for (const interest of ["fitness", "personal-finance"])
    for (const budget of ["weekend", "few-weeks", "month-or-more"])
      for (const a of ratings) for (const b of ratings) for (const c of ratings) {
        const profile = fixture(interest, "guided", budget);
        profile.skills = { buildWebPage: a, addInteractivity: b, updateData: c };
        const stop = [a, b, c].findIndex(r => r !== "independent");
        const row = rows[stop === -1 ? 3 : stop];
        const pool = entries.filter(e => e.interest === interest && e.row === row && e.status === "reviewed");
        const seen = [], used = [];
        for (;;) {
          const { entry, reason } = pickBeginner(profile, seen, used);
          if (reason === "NO_FIT") break;
          if (reason === "EXHAUSTED") {
            assert.equal(seen.length, pool.length);
            if (seen.length >= 3 && used.length >= 2) covered++;
            break;
          }
          assert.ok(pool.includes(entry));
          if (seen.length < 2) assert.equal(entry.original, seen.length === 1);
          const { conceptId, directionId } = entry;
          assert.ok(!seen.some(p => p.conceptId === conceptId && p.directionId === directionId));
          seen.unshift({ conceptId, directionId });
          if (entry.original) used.push(seen[0]);
        }
      }
  assert.equal(covered, 162, `${covered}/162 profiles covered by reviewed entries`);
});

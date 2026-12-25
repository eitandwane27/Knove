const test = require("node:test");
const assert = require("node:assert/strict");
const { SKILLS, INTEREST_TOPICS } = require("../models/recommendationProfile");
const { catalogVersion, concepts } = require("../models/projectCatalog");

test("catalog preserves the approved split and holds incomplete projects", () => {
  assert.ok(catalogVersion);
  assert.equal(concepts.length, 17);
  assert.equal(new Set(concepts.map(c => c.id)).size, 17);
  assert.equal(concepts.filter(c => c.interest === "sports").length, 10);
  assert.equal(concepts.filter(c => c.interest === "gaming").length, 7);
  assert.equal(concepts.filter(c => c.title === "Basketball Shot Chart").length, 1);
  assert.equal(concepts.find(c => c.title === "Run It Back Highlight Editor").status, "held");
  assert.deepEqual(concepts.filter(c => c.status === "held").map(c => c.id),
    ["posterized", "clutch-or-choke", "run-it-back", "dayo"]);
  assert.equal(concepts.find(c => c.id === "shot-clock").directions[0].minimumTime, "weekend");
  assert.equal(concepts.find(c => c.id === "memory-card").status, "draft");
  assert.equal(concepts.filter(c => c.status === "approved").length, 4);
  assert.deepEqual(concepts.flatMap(c => c.directions.filter(d => d.status === "approved").map(d => d.id)).sort(),
    ["cap-repair","cooldown","late-swap","playtime"]);
  for (const c of concepts) {
    assert.ok(Object.hasOwn(INTEREST_TOPICS, c.interest));
    assert.match(c.id, /^[a-z0-9-]+$/);
    assert.ok(c.title && c.level && c.audience && c.situation && c.payoff);
    assert.equal(new Set(c.directions.map(d => d.id)).size, c.directions.length);
    for (const d of c.directions) {
      assert.ok(["draft", "approved"].includes(d.status));
      assert.ok(d.id && d.decision && d.dataSource && d.demoInput && d.visibleOutcome && d.exclusions.length);
      assert.ok(["weekend", "few-weeks", "month-or-more"].includes(d.minimumTime));
      assert.ok(d.requiredSkills.length && d.requiredSkills.every(id => Object.hasOwn(SKILLS, id)));
    }
  }
});

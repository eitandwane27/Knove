const test = require("node:test");
const assert = require("node:assert/strict");
const { entries, entryKey } = require("../models/beginnerCatalog");
const { demoFor } = require("../models/beginnerFacts");

const byId = (id, row) => entries.find(e => !e.original && e.conceptId === id && e.row === row);
const expected = {
  fitness: ["Gym Membership Website", "Weekly Workout Schedule", "Exercise Alternative Finder",
    "Workout Set Tracker", "Barbell Weight Calculator", "Gym Membership Cost Calculator"],
  "personal-finance": ["Monthly Budget Breakdown", "Monthly Bill Calendar", "Subscription Cost Visualizer",
    "Savings Goal Calculator", "Bill Splitter", "Daily Allowance Calculator"],
};

test("40 review targets have unique keys even when public pairs overlap", () => {
  assert.equal(new Set(entries.map(entryKey)).size, 40);
  assert.equal(entries.filter(e => !e.original).length, 16);
  assert.equal(entries.filter(e => e.original && e.title === undefined).length, 24);
  assert.ok(entries.every(e => e.sourceUrl.startsWith("https://") && e.need && e.audience));
  assert.ok(entries.every(e => e.status === "preview" && e.revision > 0));
});

test("approved names, row counts, and original slot counts match the spec", () => {
  for (const [interest, titles] of Object.entries(expected)) {
    const topic = entries.filter(e => e.interest === interest);
    assert.deepEqual(topic.filter(e => !e.original && e.row !== "guided").map(e => e.title), titles);
    for (const [row, count] of Object.entries({ guided: 2, page: 2, click: 1, update: 3 })) {
      assert.equal(topic.filter(e => e.row === row && !e.original).length, count);
      assert.equal(topic.filter(e => e.row === row && e.original).length, 3);
    }
  }
});

test("demo results come from sample facts", () => {
  assert.match(demoFor(byId("barbell", "update")), /30 kg/);
  assert.match(demoFor(byId("split", "update")), /₱370/);
  assert.match(demoFor(byId("savings", "update")), /10 months/);
  assert.match(demoFor(byId("subscriptions", "click")), /₱2,988/);
  assert.match(demoFor(byId("allowance", "update")), /₱250/);
  assert.match(demoFor(byId("membership", "update")), /₱300 more/);
  assert.match(demoFor(byId("sets", "update")), /2 of 4/);
  const budget = byId("budget", "page");
  assert.equal(budget.facts.parts.reduce((sum, part) => sum + part.amount, 0), budget.facts.salary);
  assert.match(demoFor(budget), /₱30,000/);
  const savings = byId("savings", "update");
  assert.match(demoFor({ ...savings, facts: { ...savings.facts, goal: 3000100 } }), /11 months/);
});

test("invalid sample facts fail rather than yielding unreliable results", () => {
  const invalid = (id, facts) => {
    const entry = byId(id, id === "budget" ? "page" : "update");
    assert.throws(() => demoFor({ ...entry, facts: { ...entry.facts, ...facts } }));
  };
  invalid("budget", { salary: 1 });
  invalid("allowance", { days: 0 });
  invalid("split", { people: 0 });
  invalid("split", { total: 185001 });
  invalid("savings", { monthly: 0 });
  invalid("barbell", { totalKg: 10 });
  invalid("sets", { completed: 5 });
});

test("all targets have concise, labeled demos and guided layouts have exactly three text elements", () => {
  for (const entry of entries) {
    const demo = demoFor(entry);
    assert.match(demo, /^Sample:/);
    assert.ok(demo.trim().split(/\s+/).length <= 28, entryKey(entry) + ": " + demo);
    if (entry.row === "guided") {
      assert.ok(entry.facts.heading);
      assert.equal(entry.facts.lines.length, 2);
      assert.ok(entry.facts.lines.includes(entry.facts.emphasis));
    }
    if (entry.row === "update") assert.ok(demo.includes(entry.failureCase));
  }
});

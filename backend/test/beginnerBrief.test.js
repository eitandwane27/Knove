const test = require("node:test");
const assert = require("node:assert/strict");
const { entries, demoFor } = require("../models/beginnerCatalog");
const { FRAMEWORKS } = require("../models/recommendationProfile");
const { fixture, reviewedCopy, mockAttempts } = require("../test-support/beginner");
const { pickBeginner } = require("../services/beginnerMatcher");
const { recommendBeginner } = require("../services/recommendationService");
const { createRecommendation } = require("../controllers/recommendationController");

const p = fixture("fitness", "update");
const catalog = reviewedCopy();
const first = pickBeginner(p, [], [], catalog).entry;
const pick = pickBeginner(p, [first], [], catalog);
const circuit = catalog.find(entry => entry.row === "update" && entry.facts.kind === "circuit");

test("guided fitness accepts creative fields alone on the first try", async t => {
  const profile = fixture("fitness", "guided");
  const selected = pickBeginner(profile, [], [], catalog);
  const calls = mockAttempts(t, [{
    whyItFits: "A weekend is enough for one clear notice with one heading and two sample lines.",
    practiceNext: "Use one large emphasized line for the price.",
  }]);
  const result = await recommendBeginner(profile, [], selected);
  assert.equal(calls.length, 1);
  assert.equal(result.brief.demoTarget, demoFor(selected.entry));
  assert.equal(result.brief.copy, undefined);
});

test("all 40 references reach only matching interests and skills", async t => {
  const calls = mockAttempts(t, []);
  const library = require("../models/beginnerInspiration");
  assert.ok(library.every(ref => ref.title?.trim() && ref.idea?.trim()));
  const seen = new Set();
  for (const interest of ["fitness", "personal-finance"]) {
    for (const row of ["guided", "page", "click", "update"]) {
      const profile = fixture(interest, row);
      await recommendBeginner(profile, [], pickBeginner(profile, [], [], catalog));
      const { data, system } = calls.at(-1);
      const expected = library.filter(r => r.category.toLowerCase().replace(" ", "-") === interest &&
        r.level.toLowerCase() === row);
      assert.deepEqual(data.inspiration, expected.map(({title, idea}) => ({title, idea})));
      assert.equal(data.copy, undefined);
      assert.match(system, /inspiration/);
      expected.forEach(r => seen.add(r.id));
    }
  }
  assert.equal(seen.size, 40);
});

test("layout counts and handling a zero divisor are not sample results", async t => {
  const entry = catalog.find(e => e.conceptId === "split");
  const calls = mockAttempts(t, [{
    firstTask: "Add two labeled number fields for the bill and group size.",
    practiceNext: "Show a message when the group size is zero instead of dividing by zero.",
  }]);
  await recommendBeginner(fixture(entry.interest, entry.row), [], { entry });
  assert.equal(calls.length, 1);
});

test("interactive copy cannot contradict verified results in words", async t => {
  const entry = catalog.find(e => e.conceptId === "savings");
  const calls = mockAttempts(t, [
    { realLifeExample: "Savers reach this sample goal in six months." },
    { practiceNext: "Check that the result is eleven." },
    { whyItFits: "One screen fits a weekend." },
  ]);
  const result = await recommendBeginner(fixture(entry.interest, entry.row), [], { entry });
  assert.equal(calls.length, 3);
  assert.match(result.brief.demoTarget, /10 months/);
});

test("Click actions only choose presets and cannot also ask for typed values", async t => {
  const entry = catalog.find(e => e.conceptId === "subscriptions");
  const calls = mockAttempts(t, [
    { firstVersion: "Choose a plan and type your monthly cost to see the annual amount." },
    { stretchFeature: "Allow typed prices for the selected plan." },
    "valid",
  ]);
  const result = await recommendBeginner(fixture(entry.interest, entry.row), [], { entry });
  assert.equal(calls.length, 3);
  assert.match(result.brief.firstVersion, /Choose a billing period/);
});

test("fallback delivers only the last approved pair within one deadline", async t => {
  const calls = mockAttempts(t, ["wrong-id", "out-of-scope", "valid"]);
  const result = await recommendBeginner(p, [], pick);
  assert.deepEqual(calls.map(c => c.conceptId), [pick.entry.conceptId, pick.entry.conceptId, pick.fallback.conceptId]);
  assert.equal(new Set(calls.map(c => c.signal)).size, 1);
  assert.equal(result.conceptId, pick.fallback.conceptId);
  assert.equal(result.directionId, pick.fallback.directionId);
  assert.equal(result.brief.demoTarget, demoFor(pick.fallback));
  assert.equal(result.mode, undefined);
  assert.equal(calls[0].title, undefined);
  assert.equal(calls[0].data.fallback, undefined);
  assert.doesNotMatch(calls[0].system, /keep the same project/i);
  assert.equal(calls[0].data.references.length, 2);
  assert.ok(calls[1].data.rejection);
  assert.equal(calls[2].data.rejection, undefined);
  assert.equal(calls[2].title, pick.fallback.title);
});

test("malformed JSON consumes a try without counting as a second content rejection", async t => {
  const calls = mockAttempts(t, ["wrong-id", "malformed", "valid"]);
  const result = await recommendBeginner(p, [], pick);
  assert.equal(result.mode, "inspired");
  assert.equal(result.directionId, pick.entry.directionId);
  assert.equal(calls.length, 3);
});

test("targeted original rejects duplicate title and action without switching pair", async t => {
  const calls = mockAttempts(t, [{ title: "Old   Title!" }, { title: "Old Title" }, { firstVersion: "Mark a station complete to show the next station." }]);
  await assert.rejects(recommendBeginner(p, ["Old title", "Other\nJavaScript — Mark a station complete to show the next station"], { entry: circuit, fallback: null }), /repeated idea/);
  assert.equal(calls.length, 3);
});

test("reject invalid fields and unsupported features even in optional copy", async t => {
  const invalid = [
    { firstVersion: "Click a preset to see the matching option." },
    { firstVersion: "Switch between options to see the total." },
    { title: "My Project" }, { firstVersion: "Click this button." }, { firstVersion: "Looks great." }, { firstTask: "Plan the project." },
    { practiceNext: "" },
    { realLifeExample: "Show gym visitors ₱999 in savings." }, { stretchFeature: "Track personal records." },
    { portfolioProof: "Connect to a live price feed." }, { whyItFits: "Give personalized training advice." },
    { stretchFeature: "Add an API." }, { firstTask: "Add a field for 99 visitors." },
  ];
  const calls = mockAttempts(t, invalid.flatMap(item => [item, "valid"]));
  for (const [i, item] of invalid.entries()) {
    await recommendBeginner(p, [], pick);
    assert.equal(calls.length, 2 * (i + 1), JSON.stringify(item));
  }
});

test("static labels and heading are exact, and click cannot calculate from inputs", async t => {
  const calls = mockAttempts(t, [{ firstTask: 'Add a heading "Wrong".', firstVersion: "Show Open 9 PM.",
    firstVersionSkills: ["buildApi"], demoTarget: "Try this." }, { stretchFeature: "Enter a number to calculate cost." }, "valid"]);
  const guided = fixture("fitness", "guided");
  const result = await recommendBeginner({ ...guided, framework: "vue" }, [], { entry: catalog[0] });
  assert.equal(result.mode, "starter");
  assert.match(result.brief.firstTask, /"Gym Day Pass"/);
  assert.match(result.brief.firstVersion, /^HTML and CSS — .*Day pass ₱150.*Open 6 AM to 9 PM/);
  assert.doesNotMatch(JSON.stringify(calls[0].data), /Vue/i);
  assert.equal(result.brief.demoTarget, demoFor(catalog[0]));
  assert.equal(calls.length, 1);
  const click = fixture("fitness", "click");
  await recommendBeginner(click, [], pickBeginner(click, [], [], catalog));
  assert.equal(calls.length, 3);
});

test("all catalog versions fit generated brief limits and use verified demos", async t => {
  const calls = mockAttempts(t, []);
  for (const entry of catalog) {
    const result = await recommendBeginner(fixture(entry.interest, entry.row), [], { entry });
    assert.equal(result.brief.demoTarget, demoFor(entry));
    assert.equal(result.brief.conceptId, undefined);
    assert.equal(result.brief.status, undefined);
  }
  assert.equal(calls.length, catalog.length);
});

async function request(body) {
  const res = { code: 200, status(code) { this.code = code; return this; },
    set() { return this; }, json(value) { this.data = value; } };
  await createRecommendation({ body }, res);
  return res;
}

test("controller checks feasibility, history and key before fetch and maps failures", async t => {
  const calls = mockAttempts(t, ["wrong-id", "wrong-id", "wrong-id"]);
  const saved = entries.slice();
  t.after(() => entries.splice(0, entries.length, ...saved));
  entries.splice(0, entries.length, ...catalog.map(e => ({ ...e, status: "preview" })));
  assert.equal((await request({ ...p, level: "advanced" })).code, 400);
  assert.equal((await request({ ...p, catalog })).code, 422);
  entries.splice(0, entries.length, ...catalog);
  assert.equal((await request({ ...p, seen: catalog.filter(e => e.interest === "fitness") })).code, 409);
  delete process.env.DEEPSEEK_API_KEY;
  assert.equal((await request(p)).code, 503);
  assert.equal(calls.length, 0);
  process.env.DEEPSEEK_API_KEY = "test";
  assert.equal((await request(p)).code, 502);
  assert.equal(calls.length, 3);
  for (const [framework, prefix] of Object.entries({ ...FRAMEWORKS, none: "JavaScript" })) {
    const { code, data } = await request({ ...p, framework });
    assert.equal(code, 200);
    assert.ok(data.brief.firstVersion.startsWith(prefix + " — "));
    assert.equal(data.source, "deepseek");
  }
  t.mock.method(AbortSignal, "timeout", ms => {
    assert.equal(ms, 25000);
    return AbortSignal.abort(new DOMException("timeout", "TimeoutError"));
  });
  assert.equal((await request(p)).code, 504);
});

test("page copy cannot contradict the selected labels in an edit or optional field", async t => {
  const calls = mockAttempts(t, [
    { firstTask: 'Add the heading "Sunday Dance Lessons".' },
    { stretchFeature: 'Highlight "Free Entry" in red.' },
  ]);
  const result = await recommendBeginner(fixture("fitness", "page"), [], { entry: catalog[1] });
  assert.equal(calls.length, 3);
  assert.equal(result.brief.title, "Gym Membership Website");
});

test("changing the framework cannot recycle the same action", async t => {
  const calls = mockAttempts(t, [{ firstVersion: "Mark a station complete to show the next station." }]);
  await recommendBeginner({ ...p, framework: "vue" }, ["Other\nJavaScript — Mark a station complete to show the next station"], { entry: circuit });
  assert.equal(calls.length, 2);
});

test("Update requires a visible calculation or count after the action", async t => {
  const calls = mockAttempts(t, [
    { firstVersion: "Switch between the preset options." },
    { firstVersion: "Choose a preset to show the matching total." },
    { firstVersion: "Enter the bill and group size to see the cost per person." },
  ]);
  const entry = catalog.find(e => e.conceptId === "split");
  const result = await recommendBeginner(fixture("personal-finance", "update"), [], { entry });
  assert.equal(calls.length, 3);
  assert.match(result.brief.firstVersion, /cost per person/);
  assert.match(result.brief.realLifeExample, /friends/i);
});

test("Update actions match the selected calculation or completion counter", async t => {
  const calls = mockAttempts(t, [
    { firstVersion: "Click a preset to show the total." },
    { firstVersion: "Enter a preset bill to see the cost per person." },
    "valid",
    { firstVersion: "Enter an option to show the total." },
    { firstVersion: "Enter a bill to see remaining minutes." },
    "valid",
    { firstVersion: "Enter a duration to show the calculated time." },
    { firstVersion: "Tap a station to show the total." },
    { firstVersion: "Tap a completed station to see the next station." },
  ]);
  const split = catalog.find(e => e.conceptId === "split");
  for (const [i, entry] of [split, split, circuit].entries()) {
    await recommendBeginner(fixture(entry.interest, "update"), [], { entry });
    assert.equal(calls.length, (i + 1) * 3);
  }
});

test("static copy rejects unsupported single quotes, times and written amounts", async t => {
  const errors = [
    "The gym opens at half past six.", "Doors close a quarter to eight.", "Day pass for five.",
    "Highlight 'Free Entry' in red.", "Highlight ‘Free Entry’ in red.",
    "Highlight ‘Visitor Special’ in blue.", "Highlight 'Visitor Special' in blue.",
    "The gym closes at midnight.", "The day pass costs fifty.", "The gym opens at four.",
  ];
  const calls = mockAttempts(t, errors.flatMap(stretchFeature => [{ stretchFeature }, "valid"]));
  for (const [i, error] of errors.entries()) {
    await recommendBeginner(fixture("fitness", "page"), [], { entry: catalog[1] });
    assert.equal(calls.length, 2 * (i + 1), error);
  }
});

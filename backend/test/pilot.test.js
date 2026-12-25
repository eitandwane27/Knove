const test = require("node:test");
const assert = require("node:assert/strict");
const { approved, enableLocalBeginnerCatalog } = require("../models/beginnerCatalog");
const { fixture } = require("../test-support/beginner");
const { selectPilot } = require("../services/beginnerMatcher");
const { recommendGuidedProject, recommendProject } = require("../services/recommendationService");
const { saveProject, listProjects } = require("../controllers/projectController");

enableLocalBeginnerCatalog();
const interests = Object.keys(require("../models/recommendationProfile").PILOT_TOPICS);
const rows = ["guided", "page", "click", "update"];
function request(profile, draw, seen = []) {
  return recommendGuidedProject(profile, [], seen, [], () => draw / 100);
}

test("only curated selections and 25 distinct projects per skill and interest", async () => {
  assert.equal(approved.length, interests.length * 100);
  assert.ok(interests.includes("music"));
  assert.ok(interests.includes("education"));
  for (const key of ["ref", "conceptId", "title", "example"]) {
    assert.equal(new Set(approved.map(e => e.interest + "/" + e[key])).size, approved.length, key);
  }
  for (const interest of interests) {
    for (const row of rows) {
      const profile = fixture(interest, row);
      for (let draw = 0; draw < 100; draw++) {
        const pick = selectPilot(profile, [], [], () => draw / 100);
        assert.equal(pick.selectedMode, "curated");
      }
      const seen = [];
      const pool = approved.filter(e => e.interest === interest && e.row === row);
      assert.equal(pool.length, 25);
      for (const item of pool) {
        const result = await request(profile, 0, seen);
        assert.equal(result.conceptId, item.conceptId);
        assert.equal(result.directionId, row);
        assert.equal(result.brief.title, item.title);
        assert.ok(result.brief.firstVersion.endsWith(item.example));
        assert.equal(result.brief.demoTarget, item.check);
        seen.push(result);
      }
      assert.equal((await request(profile, 99, seen)).code, "EXHAUSTED");
    }
  }
});

test("interactive briefs focus practice and follow-up work on behavior", async () => {
  const { creativeMessages } = require("../services/creativeBeginner");
  for (const row of ["click", "update"]) {
    const profile = fixture("music", row);
    const { brief } = await request(profile, 0);
    const focus = row === "click" ? /button/i : /value/i;
    assert.match(brief.whyItFits, focus);
    assert.match(brief.practiceNext, focus);
    assert.match(brief.stretchFeature, row === "click" ? /keyboard/i : /test/i);
    const [system] = creativeMessages(profile, { row, ref: "test" }, []);
    assert.match(system.content, row === "click" ? /test.*switching/i : /test.*invalid/i);
    assert.doesNotMatch(system.content, /only improves spacing|text alignment/);
  }
});

test("full pilot history reaches the matcher over HTTP", async t => {
  const app = require("express")();
  app.use("/api", require("../routes/recommendationRoutes"));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await require("node:events").once(server, "listening");
  const seen = approved.filter(p => p.interest === "personal-finance").map(({ conceptId, directionId }) => ({ conceptId, directionId }));
  const recentIdeas = Array.from({ length: 12 }, (_, i) => i + "\n" + "x".repeat(598));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/recommend`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fixture("personal-finance", "update"), seen, recentIdeas }),
  });
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, "EXHAUSTED");
});

test("reviewed calculations, counters and boundary conditions", () => {
  const original = approved.filter(p => /^\d\d$/.test(p.id)).sort((a, b) => Number(a.id) - Number(b.id));
  const checks = [
    [0+1+1+" players", "zero"], [(4*400).toLocaleString("en-US")+" m", "negative"],
    [Math.min(4,3)+" of 3 · Complete", "fourth"], [90-35+" left", "beyond"],
    [75/50+" lengths", "zero"], ["₱"+(0+5+10), "Refresh"], ["₱"+(168-150)+" still owed", "Paid in full"],
    ["₱"+(900-350)+" left", "Goal reached"], ["₱"+(100/3).toFixed(2), "fractional"], ["₱"+70*5, "seven"],
  ];
  checks.forEach(([value, boundary], index) => {
    const item = original[index+30];
    assert.ok(item.example.includes(value), item.title);
    assert.ok(item.check.includes(boundary), item.title);
  });
  assert.ok(original[34].example.includes(150/25+" lengths"));
  assert.ok(original[36].example.includes("₱"+(200-168)+" change"));
  assert.ok(original[38].example.includes("₱"+(300/4).toFixed(2)));
});

function provider(t, ...answers) {
  const before = process.env.DEEPSEEK_API_KEY;
  process.env.DEEPSEEK_API_KEY = "fixture";
  t.after(() => {
    if (before === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = before;
  });
  return t.mock.method(global, "fetch", async () => {
    const raw = answers.shift();
    if (!raw) throw Error("offline");
    return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify(raw)}}]});
  });
}

test("curated selection skips AI, keeps identity, saves and reopens", async t => {
  const fetch = provider(t);
  const p = fixture("fitness","guided");
  const result = await request(p, 99);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(result.deliveredMode, "curated");
  assert.notEqual((await request(p, 0, [result])).conceptId, result.conceptId);
  let saved;
  const collection = {
    findOneAndUpdate: (_, change) => ({ value: saved = change.$setOnInsert }),
    find: () => ({ sort: () => ({ toArray: () => [saved] }) }),
  };
  const response = { locals: { db: { collection: name => name === "profiles" ? { findOne: () => null } : collection }, account: { _id: "user_test" } },
    json: data => data };
  for (const body of [result, await request(p, 0)]) {
    await saveProject({ body }, response);
    const [project] = (await listProjects({}, response)).projects;
    assert.equal(project.directionId, "guided");
    assert.equal(project.conceptId, body.conceptId);
    assert.deepEqual(project.brief, body.brief);
  }
});

test("every Beginner category skips the provider even with a key and a high draw", async t => {
  const fetch = provider(t);
  for (const interest of interests) {
    for (const row of rows) {
      const profile = fixture(interest, row);
      const last = approved.filter(p => p.interest === interest && p.row === row).at(-1);
      const result = await request(profile, 99, [last]);
      assert.equal(fetch.mock.callCount(), 0);
      assert.equal(result.selectedMode, "curated");
      assert.equal(result.deliveredMode, "curated");
      assert.equal(result.source, "curated");
      assert.equal(result.directionId, row);
      assert.notEqual(result.conceptId, last.conceptId);
    }
  }
});

test("standalone AI presentation retries invalid styles", async t => {
  const fetch = provider(t, {title:"wrong"}, {palette:"navy",type:"serif"});
  const profile = fixture("fitness", "guided");
  const pick = { ...selectPilot(profile), selectedMode: "personalized" };
  const result = await recommendProject(profile, [], { pick, maxAttempts: 2 });
  assert.equal(fetch.mock.callCount(), 2);
  assert.equal(result.deliveredMode, "personalized");
  assert.match(result.brief.portfolioProof, /navy/);
});

test("original page, preset and calculation keep their own row and generated sample", async t => {
  const base = { whyItFits: "Use one screen.", practiceNext: "Align the labels.", stretchFeature: "Increase contrast." };
  const answers = [
    { title: "Cycling Route Signs", realLifeExample: "Build a responsive page to help cycling groups find the right trail signs.",
      sample: { heading: "Bike paths", lines: ["Lake path · blue arrow", "Garden path · red arrow"] } },
    { title: "Climbing Wall Finder", realLifeExample: "Build a guide that helps climbers find a climbing wall for their skill level.",
      firstTask: "Add buttons for both levels.", firstVersion: "Choose a level to see the wall.",
      sample: { choices: ["Beginner: Green wall", "Advanced: Red wall"] } },
    { title: "Rowing Distance Calculator", realLifeExample: "Build a calculator that helps rowing teams estimate the distance covered in practice.",
      sample: {left:"strokes",right:"meters per stroke",result:"meters",a:12,b:3,op:"multiply"} },
  ];
  const fetch = provider(t, ...answers.map(answer => ({...base, ...answer})));
  for (const [index, row] of ["page","click","update"].entries()) {
    const profile = fixture("fitness", row);
    const pick = { ...selectPilot(profile), selectedMode: "original", creative: true };
    const result = await recommendProject(profile, [], { pick, maxAttempts: 2 });
    assert.equal(result.deliveredMode, "original", row + " " + JSON.parse(JSON.parse(fetch.mock.calls.at(-1).arguments[1].body).messages[1].content).rejection);
    assert.equal(result.conceptId, "creative-fitness-" + row);
    assert.ok(result.brief.firstVersion.includes(["blue arrow", "Red wall", "(36)"][index]));
  }
});

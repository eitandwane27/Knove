const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { fixture } = require("../test-support/beginner");
const { createApp } = require("../server");

test("fresh sessions exclude only the signed-in owner's saved projects", async t => {
  t.mock.method(Math, "random", () => 0);
  t.mock.method(require("../services/clerk"), "getAccount", async request =>
    request.get("Authorization") === "Bearer expired" ? null : { _id: request.get("Authorization").slice(7) });
  const saved = [];
  const database = async () => ({
    collection(name) {
      assert.equal(name, "projects");
      return { find: query => ({ toArray: async () => saved.filter(p => p.ownerId === query.ownerId) }) };
    },
  });
  const server = createApp({ database }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const post = async user => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/recommend`, {
      method: "POST", headers: { "Content-Type": "application/json", ...(user && { Authorization: "Bearer " + user }) },
      body: JSON.stringify(fixture("fitness", "guided")),
    });
    return { status: response.status, result: await response.json() };
  };
  const { result: first } = await post("alice");
  assert.ok(first.conceptId);
  saved.push({ ...first, ownerId: "alice", brief: { title: "Previous title" } });
  const { result: second } = await post("alice");
  assert.notEqual(second.conceptId, first.conceptId);
  saved.push({ ownerId: "alice", brief: { title: second.brief.title.toUpperCase() } });
  const { result: third } = await post("alice");
  assert.ok(![first.conceptId, second.conceptId].includes(third.conceptId));
  assert.equal((await post("bob")).result.conceptId, first.conceptId);
  assert.equal((await post()).result.conceptId, first.conceptId);
  assert.equal((await post("expired")).status, 401);
  const pool = require("../models/beginnerCatalog").projectsByInterest.get("fitness");
  saved.push(...pool.map(item => ({ ...item, ownerId: "alice" })));
  assert.equal((await post("alice")).result.code, "EXHAUSTED");
});

test("the public API serves the registered Beginner interests only", async t => {
  t.mock.method(Math, "random", () => 0.01); // Exercise curated results without external calls.
  const server = createApp().listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const post = body => fetch(`http://127.0.0.1:${server.address().port}/api/recommend`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  for (const interest of Object.keys(require("../models/recommendationProfile").PILOT_TOPICS)) {
    for (const row of ["guided", "page", "click", "update"]) {
      for (const budget of ["weekend", "few-weeks", "month-or-more"]) {
        const response = await post(fixture(interest, row, budget));
        assert.equal(response.status, 200);
        assert.equal((await response.json()).source, "curated");
      }
    }
  }
  for (const interest of ["unknown-interest"]) {
    for (const level of ["beginner", "intermediate", "advanced"]) {
      const response = await post({ ...fixture(interest, "guided"), level });
      assert.equal(response.status, 400);
    }
  }
});

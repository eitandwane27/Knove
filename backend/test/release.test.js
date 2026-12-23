const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { fixture } = require("../test-support/beginner");
const { createApp } = require("../server");

test("the public API serves only beginner Fitness and Personal Finance", async t => {
  t.mock.method(Math, "random", () => 0.01); // Exercise curated results without external calls.
  const server = createApp().listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const post = body => fetch(`http://127.0.0.1:${server.address().port}/api/recommend`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  for (const interest of ["fitness", "personal-finance"]) {
    for (const row of ["guided", "page", "click", "update"]) {
      for (const budget of ["weekend", "few-weeks", "month-or-more"]) {
        const response = await post(fixture(interest, row, budget));
        assert.equal(response.status, 200);
        assert.equal((await response.json()).source, "curated");
      }
    }
  }
  for (const interest of ["sports", "gaming"]) {
    for (const level of ["beginner", "intermediate", "advanced"]) {
      const response = await post({ ...fixture(interest, "guided"), level });
      assert.equal(response.status, 400);
    }
  }
});

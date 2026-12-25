import assert from "node:assert/strict";
import { unstable_dev } from "wrangler";
import interests from "../frontend/src/beginner.generated.js";
import fixtures from "../backend/test-support/beginner.js";

const worker = await unstable_dev("backend/worker.mjs", {
  local: true, port: 0, experimental: { disableExperimentalWarning: true },
  vars: { NODE_ENV: "production", DEEPSEEK_API_KEY: "", MONGODB_URI: "" },
});
try {
  const post = (path, body) => worker.fetch("/api/" + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const navigate = { headers: { "Sec-Fetch-Mode": "navigate" } };
  const home = await worker.fetch("/", navigate);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /<title>Knove/);
  assert.equal(await (await worker.fetch("/sso-callback", navigate)).text(), html);
  const script = html.match(/src="(\/assets\/[^"]+\.js)"/);
  assert.ok(script);
  assert.match((await worker.fetch(script[1])).headers.get("content-type"), /javascript/);
  assert.deepEqual(await (await worker.fetch("/api/health", navigate)).json(), { status: "ok" });
  assert.equal((await worker.fetch("/api/missing", navigate)).status, 404);
  assert.equal((await worker.fetch("/api/projects")).status, 401);
  for (const [method, path, body] of [
    ["PUT", "/api/profile/pin", { pinnedProjectId: null }],
    ["PATCH", "/api/projects/known/checklist", { key: "firstTask", completed: true }],
  ]) {
    const response = await worker.fetch(path, {
      method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    assert.equal(response.status, 401, path);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.match(response.headers.get("content-type"), /application\/json/);
  }
  assert.equal((await post("auth/login", {})).status, 404);
  assert.equal((await post("auth/signup", {})).status, 404);
  assert.equal((await post("projects", {})).status, 401);
  assert.equal((await post("recommend", fixtures.fixture("unknown-interest", "guided"))).status, 400);
  for (const { interest } of interests) {
    for (const row of ["guided", "page", "click", "update"]) {
      const response = await post("recommend", fixtures.fixture(interest, row));
      assert.equal(response.status, 200);
      assert.equal((await response.json()).source, "curated");
    }
  }
  console.log("Worker frontend, OAuth callback routing and API smoke tests passed");
} finally {
  await worker.stop();
}

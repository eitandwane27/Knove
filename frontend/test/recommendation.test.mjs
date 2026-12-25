import { chooseCapability, restoreProfile } from "../src/quizOptions.js";
import { validateProfile } from "../../backend/models/recommendationProfile.js";
import test from "node:test";
import assert from "node:assert/strict";
import { requestRecommendation, rememberDirection } from "../src/services/recommendationApi.js";
import { saveProject } from "../src/services/projectsApi.js";

test("signed-in recommendations require a session token and guests omit it", async t => {
  const headers = [];
  t.mock.method(globalThis, "fetch", async (_, request) => {
    headers.push(request.headers.Authorization);
    return Response.json({ brief: {} });
  });
  const request = session => requestRecommendation({}, undefined, [], [], [], session);
  await request({ getToken: async () => "active" });
  await request();
  await assert.rejects(request({ getToken: async () => null }), /sign-in/);
  assert.deepEqual(headers, ["Bearer active", undefined]);
});

test("a saved framework applies only outside the beginner quiz", async t => {
  const frameworks = [];
  t.mock.method(globalThis, "fetch", async (_, request) => {
    frameworks.push(JSON.parse(request.body).framework);
    return Response.json({ brief: {} });
  });
  for (const level of ["beginner", "intermediate", "advanced"]) {
    await requestRecommendation({ level, framework: "vue" });
  }
  assert.deepEqual(frameworks, ["none", "vue", "vue"]);
});

test("older results need no IDs and guided IDs stay out of saved briefs", async t => {
  const older = { source: "deepseek", brief: {title:"Old", firstVersion:"Try it"} };
  const pair = {conceptId:"pc-or-pass",directionId:"playtime"};
  const result = {...older,...pair};
  assert.deepEqual(rememberDirection([],older), []);
  const seen = rememberDirection([],result);
  assert.deepEqual(seen, [pair]);
  const requests = [];
  t.mock.method(globalThis,"fetch",async (_,request) => {
    requests.push(JSON.parse(request.body));
    return Response.json({code:"EXHAUSTED",error:"Change preferences"}, {status:409});
  });
  await assert.rejects(requestRecommendation({},undefined,[],seen), {code:"EXHAUSTED"});
  await assert.rejects(saveProject(result), {status:409});
  assert.deepEqual(requests,[{seen},older]);
});

test("submitted capabilities use the existing API contract", async t => {
  const base = restoreProfile({ assessmentVersion: 2, level: "beginner", framework: "vue", interest: "fitness" }, true);
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_, request) => {
    requests.push(JSON.parse(request.body));
    return Response.json({ brief: {} });
  });
  const N = "new", I = "independent";
  for (const [row, buildWebPage, addInteractivity, updateData] of [
    ["guided", N,N,N], ["page", I,N,N], ["click", I,I,N], ["update", I,I,I],
  ]) {
    await requestRecommendation(chooseCapability(base, row));
    const body = requests.shift();
    assert.equal(body.framework, "none");
    assert.equal(body.timeBudget, "weekend");
    assert.equal(body.assessmentVersion, 2);
    assert.equal(body.level, "beginner");
    assert.ok(!("capability" in body));
    assert.deepEqual(validateProfile(body).profile.skills, { buildWebPage, addInteractivity, updateData });
  }
});

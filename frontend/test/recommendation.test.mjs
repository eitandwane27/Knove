import test from "node:test";
import assert from "node:assert/strict";
import { requestRecommendation, rememberDirection } from "../src/services/recommendationApi.js";
import { saveProject } from "../src/services/projectsApi.js";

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

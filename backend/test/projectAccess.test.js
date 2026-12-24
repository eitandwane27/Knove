const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { generateKeyPair, exportJWK, SignJWT } = require("jose");
const { createApp } = require("../server");

test("project reads and updates belong to the verified session, even with a known project ID", async t => {
  const issuer = "https://knove.example";
  const origin = "http://localhost:5173";
  process.env.CLERK_ISSUER = issuer;
  process.env.CLERK_AUTHORIZED_PARTIES = origin;
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const key = await exportJWK(publicKey);
  const request = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(String(url), issuer + "/.well-known/jwks.json");
    return Response.json({ keys: [{ ...key, kid: "test" }] });
  });
  const project = { _id: "known", status: "ongoing" };
  const belongs = query => query.ownerId === issuer + "/user_A";
  const projects = [project];
  const collection = {
    findOne: query => belongs(query) && projects.find(p => p._id === query._id),
    find: query => ({ sort: () => ({ toArray: () => belongs(query) ? projects : [] }) }),
    findOneAndUpdate(query, update, options) {
      assert.deepEqual(options.projection, { ownerId: 0 });
      assert.equal(options.returnDocument, "after");
      let item = this.findOne(query);
      if (!item && options.upsert && belongs(query)) {
        const { ownerId, ...fields } = update.$setOnInsert;
        projects.push(item = { _id: query._id, ...fields });
      }
      if (!item) return null;
      Object.assign(item, update.$set);
      if (update.$addToSet) item.completedStepKeys = [...new Set([...(item.completedStepKeys ?? []), update.$addToSet.completedStepKeys])];
      if (update.$pull) item.completedStepKeys = item.completedStepKeys?.filter(k => k !== update.$pull.completedStepKeys);
      return item;
    },
  };
  const names = new Map();
  const profiles = {
    findOne: ({ _id }) => names.get(_id),
    updateOne: ({ _id }, update, options) => {
      assert.ok(options.upsert);
      names.set(_id, { ...names.get(_id), ...update.$set });
    },
  };
  let connections = 0;
  const server = createApp({ database: async () => {
    connections++;
    return { collection: name => name === "profiles" ? profiles : collection };
  } }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/projects";
  const call = async (user, edit = false, profile = false, displayName, write) => {
    const token = await new SignJWT({ azp: origin, sid: "sess_123" }).setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(issuer).setSubject(user).setIssuedAt().setNotBefore(0).setExpirationTime("1m").sign(privateKey);
    if (write) return request(new URL("/api/" + write.path, url), {
      headers: { Authorization: "Bearer " + token, "Content-Type": write.type ?? "application/json" },
      method: write.method, body: JSON.stringify(write.body),
    });
    return request(profile ? url.replace("/projects", "/profile") : url + (edit ? "/known" : ""), {
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      ...(displayName !== undefined && { method: "PUT", body: JSON.stringify({ displayName, _id: "other" }) }),
      ...(edit && { method: "PATCH", body: JSON.stringify({ ownerId: issuer + "/user_A", status: "ongoing" }) }),
    });
  };
  assert.equal((await call("invalid")).status, 401);
  assert.equal(connections, 0);
  const profile = (user, name) => call(user, false, true, name);
  assert.equal((await profile("invalid", "Alex")).status, 401);
  assert.deepEqual(await (await profile("user_A")).json(), { displayName: null });
  for (const bad of ["  ", "x".repeat(41), {}, null]) {
    assert.equal((await profile("user_A", bad)).status, 400);
  }
  assert.equal((await profile("user_A", " Alex ")).status, 200);
  assert.deepEqual(await (await profile("user_A")).json(), { displayName: "Alex" });
  assert.deepEqual(await (await profile("user_B")).json(), { displayName: null });
  await profile("user_B", "Alex");
  await profile("user_A", "June");
  assert.deepEqual(await (await profile("user_A")).json(), { displayName: "June" });
  assert.deepEqual(await (await profile("user_B")).json(), { displayName: "Alex" });
  assert.deepEqual(await (await call("user_A")).json(), { projects: [{ ...project, stepKeys: [], completedStepKeys: [] }], pinnedProjectId: null });
  assert.deepEqual(await (await call("user_B")).json(), { projects: [], pinnedProjectId: null });
  assert.equal((await call("user_B", true)).status, 404);
  assert.equal((await call("user_A", true)).status, 200);
  const send = (path, method, body, user = "user_A", type) => call(user, false, false, undefined, { path, method, body, type });
  const pin = (pinnedProjectId, user) => send("profile/pin", "PUT", { pinnedProjectId }, user);
  const library = async (user = "user_A") => (await call(user)).json();
  projects.push({ _id: "second" });
  assert.equal((await pin("known", "invalid")).status, 401);
  assert.equal((await send("profile/pin", "PUT", {}, "user_A", "text/plain")).status, 415);
  assert.deepEqual(await (await pin("known")).json(), { pinnedProjectId: "known" });
  await profile("user_A", "Jane");
  for (const body of [{}, ...[" ", 1, {}].map(pinnedProjectId => ({ pinnedProjectId })), { pinnedProjectId: null, ownerId: "other" }]) {
    assert.equal((await send("profile/pin", "PUT", body)).status, 400);
  }
  for (const res of [await pin("missing"), await pin("known", "user_B")]) {
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: "This saved project could not be found." });
  }
  assert.equal((await library()).pinnedProjectId, "known");
  assert.equal((await library("user_B")).pinnedProjectId, null);
  await pin("second");
  assert.equal((await library()).pinnedProjectId, "second");
  assert.deepEqual(await (await profile("user_A")).json(), { displayName: "Jane" });
  projects.pop();
  assert.equal((await library()).pinnedProjectId, null);
  assert.equal(names.get(issuer + "/user_A").pinnedProjectId, "second");
  assert.equal((await pin(null)).status, 200);
  assert.equal(names.get(issuer + "/user_A").pinnedProjectId, null);
  assert.equal((await library()).pinnedProjectId, null);
  const brief = { title: "Personal", firstVersion: "HTML and CSS: Start", whyItFits: "Practice",
    practiceNext: "Style", stretchFeature: "More", firstTask: "My own heading", portfolioProof: "Show design", demoTarget: "Check it" };
  for (const [fields, keys] of [
    [brief, ["firstTask", "portfolioProof", "demoTarget"]],
    [{ ...brief, portfolioProof: " " }, ["firstTask", "demoTarget"]],
    [{ firstVersion: "Start" }, ["firstVersion"]],
  ]) {
    Object.assign(project, { brief: fields, conceptId: "unknown", completedStepKeys: ["firstTask", "firstTask", "bad"] });
    const [item] = (await library()).projects;
    assert.deepEqual(item.stepKeys, keys);
    assert.deepEqual(item.completedStepKeys, keys.filter(k => k === "firstTask"));
    assert.equal(item.interest, undefined);
  }
  const { conceptId, directionId, interest } = require("../models/beginnerCatalog").approved[0];
  const save = async () => (await (await send("projects", "POST", {
    brief, source: "deepseek", deliveredMode: "personalized", conceptId, directionId,
  })).json()).project;
  const saved = await save();
  assert.equal(saved.interest, interest);
  assert.deepEqual(saved.brief, brief);
  const path = "projects/" + saved._id;
  const step = (key, completed, user) => send(path + "/checklist", "PATCH", { key, completed }, user);
  for (const args of [["firstVersion", true], ["brief.title", false], [0, true], ["firstTask", 1]]) {
    assert.equal((await step(...args)).status, 400);
  }
  assert.equal((await send(path + "/checklist", "PATCH", { ownerId: "other", key: "firstTask", completed: true })).status, 400);
  assert.equal((await step("firstTask", true, "user_B")).status, 404);
  assert.equal((await step("firstTask", true, "invalid")).status, 401);
  await Promise.all([step("firstTask", true), step("demoTarget", true)]);
  const checked = (await (await step("firstTask", true)).json()).project;
  assert.deepEqual(checked.completedStepKeys, ["firstTask", "demoTarget"]);
  assert.equal(checked.status, "not-started");
  const changed = (await (await send(path, "PATCH", { status: "done" })).json()).project;
  assert.deepEqual(changed.completedStepKeys, checked.completedStepKeys);
  for (let i = 0; i < 2; i++) {
    const result = (await (await step("firstTask", false)).json()).project;
    assert.deepEqual(result.completedStepKeys, ["demoTarget"]);
    assert.equal(result.status, "done");
    assert.ok(!("ownerId" in result));
    assert.deepEqual(await save(), result);
  }
  assert.equal(projects.length, 2);
  assert.ok(!("stepKeys" in projects[1]));
  for (const { brief: content, ...rest } of [projects[1], (await library()).projects[1]]) {
    assert.deepEqual(content, brief);
    assert.ok(!JSON.stringify(rest).includes(brief.firstTask));
  }
});
